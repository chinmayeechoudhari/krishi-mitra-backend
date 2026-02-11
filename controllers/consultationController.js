const Consultation = require('../models/Consultation');
const Expert = require('../models/Expert');
const User = require('../models/User');
const Crop = require('../models/Crop');
const mongoose = require('mongoose');

/**
 * @desc    Create new consultation request
 * @route   POST /api/consultations
 * @access  Private (Farmer)
 */
exports.createConsultation = async (req, res) => {
  try {
    const {
      expert,
      consultationType,
      scheduledDate,
      scheduledTime,
      problem,
      visitDetails
    } = req.body;

    // Validate required fields
    if (!expert || !consultationType || !problem || !problem.title) {
      return res.status(400).json({
        success: false,
        message: 'Please provide expert, consultation type, and problem details'
      });
    }

    // Verify expert exists and is active
    const expertDoc = await Expert.findById(expert);

    if (!expertDoc || !expertDoc.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found or inactive'
      });
    }

    // Check if expert offers this service type
    if (consultationType === 'chat' && !expertDoc.services.chat.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Expert does not offer chat consultations'
      });
    }

    if (consultationType === 'phone-call' && !expertDoc.services.phoneCall.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Expert does not offer phone call consultations'
      });
    }

    if (consultationType === 'visit' && !expertDoc.services.visit.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Expert does not offer visit consultations'
      });
    }

    // Create consultation
    const consultation = await Consultation.create({
      farmer: req.user._id,
      expert,
      consultationType,
      scheduledDate,
      scheduledTime,
      problem,
      visitDetails: consultationType === 'visit' ? visitDetails : undefined,
      status: 'requested'
    });

    // Populate expert and farmer details
    await consultation.populate('expert', 'name profileImage specialization services rating');
    await consultation.populate('farmer', 'name phoneNumber farmDetails.location');

    res.status(201).json({
      success: true,
      message: 'Consultation request created successfully',
      data: consultation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating consultation',
      error: error.message
    });
  }
};

/**
 * @desc    Get all consultations for logged-in user
 * @route   GET /api/consultations
 * @access  Private (Farmer/Expert)
 */
exports.getConsultations = async (req, res) => {
  try {
    const {
      status,
      consultationType,
      expertId,
      farmerId,
      page = 1,
      limit = 20
    } = req.query;

    // Build query based on user role
    const query = {};

    // If user is farmer, show their consultations
    if (req.user.role === 'farmer' || !req.user.role) {
      query.farmer = req.user._id;
    }

    // If user is expert, show consultations assigned to them
    if (req.user.role === 'expert') {
      query.expert = req.user.expertId; // Assuming expert user has expertId reference
    }

    // Additional filters
    if (status) {
      query.status = status;
    }

    if (consultationType) {
      query.consultationType = consultationType;
    }

    if (expertId) {
      query.expert = expertId;
    }

    if (farmerId) {
      query.farmer = farmerId;
    }

    // Pagination
    const skip = (page - 1) * limit;

    const consultations = await Consultation.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('farmer', 'name phoneNumber profileImage farmDetails.location')
      .populate('expert', 'name profileImage specialization services rating')
      .populate('problem.relatedCrop', 'cropName currentStage');

    const total = await Consultation.countDocuments(query);

    res.status(200).json({
      success: true,
      count: consultations.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: consultations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching consultations',
      error: error.message
    });
  }
};

/**
 * @desc    Get single consultation by ID
 * @route   GET /api/consultations/:id
 * @access  Private
 */
exports.getConsultationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id)
      .populate('farmer', 'name phoneNumber email profileImage farmDetails')
      .populate('expert', 'name phoneNumber email profileImage specialization services rating')
      .populate('problem.relatedCrop', 'cropName currentStage currentHealth')
      .populate('parentConsultation', 'problem.title consultationType createdAt')
      .populate('followUpConsultations', 'problem.title consultationType status createdAt');

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is authorized to view this consultation
    const isFarmer = consultation.farmer._id.toString() === req.user._id.toString();
    const isExpert = req.user.expertId && consultation.expert._id.toString() === req.user.expertId.toString();

    if (!isFarmer && !isExpert && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this consultation'
      });
    }

    res.status(200).json({
      success: true,
      data: consultation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching consultation',
      error: error.message
    });
  }
};

/**
 * @desc    Update consultation status
 * @route   PUT /api/consultations/:id/status
 * @access  Private (Expert/Farmer)
 */
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Please provide status'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Validate status transitions
    const validTransitions = {
      'requested': ['accepted', 'rejected', 'cancelled'],
      'accepted': ['in-progress', 'cancelled'],
      'in-progress': ['completed', 'cancelled'],
      'completed': [],
      'cancelled': [],
      'rejected': []
    };

    if (!validTransitions[consultation.status].includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change status from ${consultation.status} to ${status}`
      });
    }

    consultation.status = status;

    // If status is in-progress, set start time for call
    if (status === 'in-progress' && consultation.consultationType === 'phone-call') {
      consultation.callDetails = consultation.callDetails || {};
      consultation.callDetails.startTime = Date.now();
    }

    // If status is completed, calculate duration and update expert stats
    if (status === 'completed') {
      if (consultation.consultationType === 'phone-call' && consultation.callDetails?.startTime) {
        consultation.callDetails.endTime = Date.now();
        const durationMs = consultation.callDetails.endTime - consultation.callDetails.startTime;
        consultation.callDetails.actualDuration = Math.floor(durationMs / (1000 * 60));
        consultation.duration = consultation.callDetails.actualDuration;
      }

      // Update expert stats
      const expert = await Expert.findById(consultation.expert);
      if (expert) {
        expert.stats.totalConsultations += 1;
        if (consultation.consultationType === 'chat') expert.stats.totalChats += 1;
        if (consultation.consultationType === 'phone-call') expert.stats.totalCalls += 1;
        if (consultation.consultationType === 'visit') expert.stats.totalVisits += 1;
        await expert.save();
      }
    }

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Consultation status updated successfully',
      data: consultation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating consultation status',
      error: error.message
    });
  }
};

/**
 * @desc    Send message in chat consultation
 * @route   POST /api/consultations/:id/messages
 * @access  Private
 */
exports.sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { messageType, content, media } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    if (!content && !media) {
      return res.status(400).json({
        success: false,
        message: 'Please provide message content or media'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    if (consultation.consultationType !== 'chat') {
      return res.status(400).json({
        success: false,
        message: 'This consultation is not a chat type'
      });
    }

    // Check if user is participant
    const isFarmer = consultation.farmer.toString() === req.user._id.toString();
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isFarmer && !isExpert) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to send messages in this consultation'
      });
    }

    // Determine sender
    const sender = isFarmer ? 'farmer' : 'expert';

    // Add message
    consultation.messages.push({
      sender,
      messageType: messageType || 'text',
      content,
      media,
      timestamp: Date.now(),
      isRead: false
    });

    // Update consultation status if needed
    if (consultation.status === 'accepted') {
      consultation.status = 'in-progress';
    }

    await consultation.save();

    const newMessage = consultation.messages[consultation.messages.length - 1];

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: newMessage
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending message',
      error: error.message
    });
  }
};

/**
 * @desc    Mark messages as read
 * @route   PUT /api/consultations/:id/messages/read
 * @access  Private
 */
exports.markMessagesAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is participant
    const isFarmer = consultation.farmer.toString() === req.user._id.toString();
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isFarmer && !isExpert) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    // Mark messages as read (mark messages from the other party)
    const otherSender = isFarmer ? 'expert' : 'farmer';
    consultation.messages.forEach(message => {
      if (message.sender === otherSender && !message.isRead) {
        message.isRead = true;
      }
    });

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error marking messages as read',
      error: error.message
    });
  }
};

/**
 * @desc    Add solution/advice to consultation
 * @route   POST /api/consultations/:id/solution
 * @access  Private (Expert)
 */
exports.addSolution = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      summary,
      detailedAdvice,
      recommendations,
      prescribedProducts,
      followUpRequired,
      followUpDate,
      documents
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is the assigned expert
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isExpert && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add solution'
      });
    }

    // Add solution
    consultation.solution = {
      summary,
      detailedAdvice,
      recommendations: recommendations || [],
      prescribedProducts: prescribedProducts || [],
      followUpRequired: followUpRequired || false,
      followUpDate,
      documents: documents || []
    };

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Solution added successfully',
      data: consultation.solution
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding solution',
      error: error.message
    });
  }
};

/**
 * @desc    Add visit report
 * @route   POST /api/consultations/:id/visit-report
 * @access  Private (Expert)
 */
exports.addVisitReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { visitReport, visitPhotos, actualVisitDate, visitDuration } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    if (consultation.consultationType !== 'visit') {
      return res.status(400).json({
        success: false,
        message: 'This consultation is not a visit type'
      });
    }

    // Check if user is the assigned expert
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isExpert && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add visit report'
      });
    }

    // Update visit details
    consultation.visitDetails = consultation.visitDetails || {};
    if (visitReport) consultation.visitDetails.visitReport = visitReport;
    if (visitPhotos) consultation.visitDetails.visitPhotos = visitPhotos;
    if (actualVisitDate) consultation.visitDetails.actualVisitDate = actualVisitDate;
    if (visitDuration) consultation.visitDetails.visitDuration = visitDuration;

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Visit report added successfully',
      data: consultation.visitDetails
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding visit report',
      error: error.message
    });
  }
};

/**
 * @desc    Rate consultation (by farmer)
 * @route   POST /api/consultations/:id/rate
 * @access  Private (Farmer)
 */
exports.rateConsultation = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, feedback } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid rating between 1 and 5'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is the farmer
    if (consultation.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to rate this consultation'
      });
    }

    // Check if consultation is completed
    if (consultation.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed consultations'
      });
    }

    // Check if already rated
    if (consultation.farmerRating?.rating) {
      return res.status(400).json({
        success: false,
        message: 'You have already rated this consultation'
      });
    }

    // Add rating
    consultation.farmerRating = {
      rating,
      feedback,
      ratedAt: Date.now()
    };

    await consultation.save();

    // Add review to expert
    const expert = await Expert.findById(consultation.expert);
    if (expert) {
      expert.reviews.push({
        farmer: consultation.farmer,
        rating,
        comment: feedback,
        createdAt: Date.now()
      });
      expert.calculateAverageRating();
      await expert.save();
    }

    res.status(200).json({
      success: true,
      message: 'Consultation rated successfully',
      data: consultation.farmerRating
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error rating consultation',
      error: error.message
    });
  }
};

/**
 * @desc    Cancel consultation
 * @route   POST /api/consultations/:id/cancel
 * @access  Private
 */
exports.cancelConsultation = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is participant
    const isFarmer = consultation.farmer.toString() === req.user._id.toString();
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isFarmer && !isExpert) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this consultation'
      });
    }

    // Check if already completed or cancelled
    if (consultation.status === 'completed' || consultation.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel ${consultation.status} consultation`
      });
    }

    // Determine who cancelled
    const cancelledBy = isFarmer ? 'farmer' : 'expert';

    // Calculate refund if payment was made
    let refundAmount = 0;
    if (consultation.payment?.isPaid) {
      refundAmount = consultation.payment.amount;
    }

    // Update consultation
    consultation.status = 'cancelled';
    consultation.cancellation = {
      cancelledBy,
      reason,
      cancelledAt: Date.now(),
      refundAmount,
      refundStatus: refundAmount > 0 ? 'pending' : undefined
    };

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Consultation cancelled successfully',
      data: {
        status: consultation.status,
        cancellation: consultation.cancellation
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error cancelling consultation',
      error: error.message
    });
  }
};

/**
 * @desc    Create follow-up consultation
 * @route   POST /api/consultations/:id/follow-up
 * @access  Private (Farmer)
 */
exports.createFollowUp = async (req, res) => {
  try {
    const { id } = req.params;
    const { problem, consultationType, scheduledDate, scheduledTime } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const parentConsultation = await Consultation.findById(id);

    if (!parentConsultation) {
      return res.status(404).json({
        success: false,
        message: 'Parent consultation not found'
      });
    }

    // Check if user is the farmer
    if (parentConsultation.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to create follow-up'
      });
    }

    // Create follow-up consultation
    const followUp = await Consultation.create({
      farmer: parentConsultation.farmer,
      expert: parentConsultation.expert,
      consultationType: consultationType || parentConsultation.consultationType,
      scheduledDate,
      scheduledTime,
      problem,
      isFollowUp: true,
      parentConsultation: id,
      status: 'requested'
    });

    // Add to parent's follow-up list
    parentConsultation.followUpConsultations.push(followUp._id);
    await parentConsultation.save();

    // Populate details
    await followUp.populate('expert', 'name profileImage specialization services');
    await followUp.populate('farmer', 'name phoneNumber');

    res.status(201).json({
      success: true,
      message: 'Follow-up consultation created successfully',
      data: followUp
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating follow-up consultation',
      error: error.message
    });
  }
};

/**
 * @desc    Update payment details
 * @route   PUT /api/consultations/:id/payment
 * @access  Private
 */
exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, paymentMethod, transactionId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is the farmer
    if (consultation.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update payment'
      });
    }

    // Update payment details
    consultation.payment = {
      amount: amount || consultation.payment?.amount || 0,
      isPaid: true,
      paymentMethod,
      transactionId,
      paidAt: Date.now()
    };

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Payment updated successfully',
      data: consultation.payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating payment',
      error: error.message
    });
  }
};

/**
 * @desc    Get consultation statistics for user
 * @route   GET /api/consultations/statistics
 * @access  Private
 */
exports.getConsultationStatistics = async (req, res) => {
  try {
    const userId = req.user._id;
    const isExpert = req.user.role === 'expert';

    const query = isExpert 
      ? { expert: req.user.expertId }
      : { farmer: userId };

    const total = await Consultation.countDocuments(query);
    const completed = await Consultation.countDocuments({ ...query, status: 'completed' });
    const inProgress = await Consultation.countDocuments({ ...query, status: 'in-progress' });
    const pending = await Consultation.countDocuments({ ...query, status: 'requested' });
    const cancelled = await Consultation.countDocuments({ ...query, status: 'cancelled' });

    const consultationsByType = await Consultation.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$consultationType',
          count: { $sum: 1 }
        }
      }
    ]);

    const avgRating = await Consultation.aggregate([
      { $match: { ...query, 'farmerRating.rating': { $exists: true } } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$farmerRating.rating' }
        }
      }
    ]);

    const statistics = {
      total,
      completed,
      inProgress,
      pending,
      cancelled,
      byType: consultationsByType.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      averageRating: avgRating.length > 0 ? avgRating[0].averageRating.toFixed(2) : 0
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching consultation statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Get upcoming consultations
 * @route   GET /api/consultations/upcoming
 * @access  Private
 */
exports.getUpcomingConsultations = async (req, res) => {
  try {
    const userId = req.user._id;
    const isExpert = req.user.role === 'expert';

    const query = {
      status: { $in: ['requested', 'accepted', 'in-progress'] },
      scheduledDate: { $gte: new Date() }
    };

    if (isExpert) {
      query.expert = req.user.expertId;
    } else {
      query.farmer = userId;
    }

    const consultations = await Consultation.find(query)
      .sort({ scheduledDate: 1 })
      .limit(10)
      .populate('farmer', 'name phoneNumber profileImage')
      .populate('expert', 'name phoneNumber profileImage specialization')
      .populate('problem.relatedCrop', 'cropName currentStage');

    res.status(200).json({
      success: true,
      count: consultations.length,
      data: consultations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching upcoming consultations',
      error: error.message
    });
  }
};

/**
 * @desc    Add notes to consultation
 * @route   PUT /api/consultations/:id/notes
 * @access  Private
 */
exports.addNotes = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID'
      });
    }

    const consultation = await Consultation.findById(id);

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found'
      });
    }

    // Check if user is participant
    const isFarmer = consultation.farmer.toString() === req.user._id.toString();
    const isExpert = req.user.expertId && consultation.expert.toString() === req.user.expertId.toString();

    if (!isFarmer && !isExpert) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add notes'
      });
    }

    // Add notes
    if (isFarmer) {
      consultation.farmerNotes = notes;
    } else {
      consultation.expertNotes = notes;
    }

    await consultation.save();

    res.status(200).json({
      success: true,
      message: 'Notes added successfully',
      data: {
        farmerNotes: consultation.farmerNotes,
        expertNotes: consultation.expertNotes
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding notes',
      error: error.message
    });
  }
};

module.exports = exports;
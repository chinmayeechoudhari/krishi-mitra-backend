const Expert = require('../models/Expert');
const mongoose = require('mongoose');

/**
 * @desc    Create new expert
 * @route   POST /api/experts
 * @access  Private (Admin)
 */
exports.createExpert = async (req, res) => {
  try {
    const {
      name,
      email,
      phoneNumber,
      specialization,
      crops,
      soilTypes,
      qualifications,
      experience,
      designation,
      organization,
      certifications,
      languages,
      availability,
      services,
      location,
      bio,
      socialLinks
    } = req.body;

    // Validate required fields
    if (!name || !email || !phoneNumber || !specialization || !experience || !languages) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields'
      });
    }

    // Check if expert already exists
    const expertExists = await Expert.findOne({ email });

    if (expertExists) {
      return res.status(400).json({
        success: false,
        message: 'Expert already exists with this email'
      });
    }

    // Create expert
    const expert = await Expert.create({
      name,
      email,
      phoneNumber,
      specialization,
      crops: crops || [],
      soilTypes: soilTypes || [],
      qualifications: qualifications || [],
      experience,
      designation,
      organization,
      certifications: certifications || [],
      languages,
      availability: availability || {},
      services: services || {},
      location: location || {},
      bio,
      socialLinks: socialLinks || {}
    });

    res.status(201).json({
      success: true,
      message: 'Expert created successfully',
      data: expert
    });
  } catch (error) {
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Expert with this email already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating expert',
      error: error.message
    });
  }
};

/**
 * @desc    Get all experts with filtering
 * @route   GET /api/experts
 * @access  Public
 */
exports.getExperts = async (req, res) => {
  try {
    const {
      specialization,
      crop,
      soilType,
      state,
      district,
      language,
      availability,
      minRating,
      service,
      isFeatured,
      sortBy = 'rating',
      page = 1,
      limit = 20
    } = req.query;

    // Build query
    const query = { isActive: true };

    if (specialization) {
      query.specialization = { $in: [specialization] };
    }

    if (crop) {
      query.crops = { $in: [crop] };
    }

    if (soilType) {
      query.soilTypes = { $in: [soilType] };
    }

    if (state) {
      query['location.state'] = new RegExp(state, 'i');
    }

    if (district) {
      query['location.district'] = new RegExp(district, 'i');
    }

    if (language) {
      query.languages = { $in: [language] };
    }

    if (availability) {
      query['availability.status'] = availability;
    }

    if (minRating) {
      query['rating.average'] = { $gte: parseFloat(minRating) };
    }

    if (service === 'chat') {
      query['services.chat.enabled'] = true;
    } else if (service === 'phoneCall') {
      query['services.phoneCall.enabled'] = true;
    } else if (service === 'visit') {
      query['services.visit.enabled'] = true;
    }

    if (isFeatured === 'true') {
      query.isFeatured = true;
    }

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'rating':
        sortOption = { 'rating.average': -1, 'rating.count': -1 };
        break;
      case 'experience':
        sortOption = { 'experience.years': -1 };
        break;
      case 'consultations':
        sortOption = { 'stats.totalConsultations': -1 };
        break;
      case 'responseTime':
        sortOption = { 'stats.responseTime': 1 };
        break;
      case 'name':
        sortOption = { name: 1 };
        break;
      default:
        sortOption = { isFeatured: -1, 'rating.average': -1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const experts = await Expert.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .select('-reviews -__v');

    const total = await Expert.countDocuments(query);

    res.status(200).json({
      success: true,
      count: experts.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: experts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching experts',
      error: error.message
    });
  }
};

/**
 * @desc    Get single expert by ID
 * @route   GET /api/experts/:id
 * @access  Public
 */
exports.getExpertById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id)
      .populate('reviews.farmer', 'name profileImage farmDetails.location.state');

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    res.status(200).json({
      success: true,
      data: expert
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching expert',
      error: error.message
    });
  }
};

/**
 * @desc    Update expert
 * @route   PUT /api/experts/:id
 * @access  Private (Admin/Expert)
 */
exports.updateExpert = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    let expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Update expert
    expert = await Expert.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Expert updated successfully',
      data: expert
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating expert',
      error: error.message
    });
  }
};

/**
 * @desc    Delete expert
 * @route   DELETE /api/experts/:id
 * @access  Private (Admin)
 */
exports.deleteExpert = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Soft delete
    expert.isActive = false;
    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Expert deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting expert',
      error: error.message
    });
  }
};

/**
 * @desc    Update expert availability
 * @route   PUT /api/experts/:id/availability
 * @access  Private (Expert)
 */
exports.updateAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, schedule } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Update availability
    if (status) {
      expert.availability.status = status;
    }

    if (schedule) {
      expert.availability.schedule = schedule;
    }

    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Availability updated successfully',
      data: expert.availability
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating availability',
      error: error.message
    });
  }
};

/**
 * @desc    Update expert services
 * @route   PUT /api/experts/:id/services
 * @access  Private (Admin/Expert)
 */
exports.updateServices = async (req, res) => {
  try {
    const { id } = req.params;
    const services = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Update services
    expert.services = { ...expert.services, ...services };
    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Services updated successfully',
      data: expert.services
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating services',
      error: error.message
    });
  }
};

/**
 * @desc    Add review for expert
 * @route   POST /api/experts/:id/reviews
 * @access  Private (Farmer)
 */
exports.addReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid rating between 1 and 5'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Check if user already reviewed
    const existingReview = expert.reviews.find(
      review => review.farmer.toString() === req.user._id.toString()
    );

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this expert'
      });
    }

    // Add review
    expert.reviews.push({
      farmer: req.user._id,
      rating,
      comment,
      createdAt: Date.now()
    });

    // Recalculate average rating
    expert.calculateAverageRating();

    await expert.save();

    // Populate the newly added review
    await expert.populate('reviews.farmer', 'name profileImage');

    const newReview = expert.reviews[expert.reviews.length - 1];

    res.status(201).json({
      success: true,
      message: 'Review added successfully',
      data: {
        review: newReview,
        averageRating: expert.rating.average,
        totalReviews: expert.rating.count
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding review',
      error: error.message
    });
  }
};

/**
 * @desc    Update review
 * @route   PUT /api/experts/:id/reviews/:reviewId
 * @access  Private (Farmer)
 */
exports.updateReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;
    const { rating, comment } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert or review ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Find review
    const review = expert.reviews.id(reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Check ownership
    if (review.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this review'
      });
    }

    // Update review
    if (rating) {
      if (rating < 1 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: 'Rating must be between 1 and 5'
        });
      }
      review.rating = rating;
    }

    if (comment !== undefined) {
      review.comment = comment;
    }

    // Recalculate average rating
    expert.calculateAverageRating();

    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Review updated successfully',
      data: {
        review,
        averageRating: expert.rating.average,
        totalReviews: expert.rating.count
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating review',
      error: error.message
    });
  }
};

/**
 * @desc    Delete review
 * @route   DELETE /api/experts/:id/reviews/:reviewId
 * @access  Private (Farmer/Admin)
 */
exports.deleteReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert or review ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Find review
    const review = expert.reviews.id(reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Check ownership (allow admin to delete any review)
    if (review.farmer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this review'
      });
    }

    // Remove review
    expert.reviews.pull(reviewId);

    // Recalculate average rating
    expert.calculateAverageRating();

    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Review deleted successfully',
      data: {
        averageRating: expert.rating.average,
        totalReviews: expert.rating.count
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting review',
      error: error.message
    });
  }
};

/**
 * @desc    Get expert reviews
 * @route   GET /api/experts/:id/reviews
 * @access  Public
 */
exports.getReviews = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10, sortBy = 'recent' } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id)
      .populate('reviews.farmer', 'name profileImage farmDetails.location.state');

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Sort reviews
    let reviews = [...expert.reviews];
    if (sortBy === 'rating-high') {
      reviews.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'rating-low') {
      reviews.sort((a, b) => a.rating - b.rating);
    } else {
      reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    // Pagination
    const skip = (page - 1) * limit;
    const paginatedReviews = reviews.slice(skip, skip + parseInt(limit));

    res.status(200).json({
      success: true,
      count: paginatedReviews.length,
      total: reviews.length,
      totalPages: Math.ceil(reviews.length / limit),
      currentPage: parseInt(page),
      averageRating: expert.rating.average,
      data: paginatedReviews
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching reviews',
      error: error.message
    });
  }
};

/**
 * @desc    Get featured experts
 * @route   GET /api/experts/featured
 * @access  Public
 */
exports.getFeaturedExperts = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const experts = await Expert.find({
      isActive: true,
      isFeatured: true
    })
      .sort({ 'rating.average': -1 })
      .limit(parseInt(limit))
      .select('-reviews -__v');

    res.status(200).json({
      success: true,
      count: experts.length,
      data: experts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching featured experts',
      error: error.message
    });
  }
};

/**
 * @desc    Search experts
 * @route   GET /api/experts/search
 * @access  Public
 */
exports.searchExperts = async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;

    if (!q || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const query = {
      isActive: true,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { specialization: { $regex: q, $options: 'i' } },
        { crops: { $regex: q, $options: 'i' } },
        { designation: { $regex: q, $options: 'i' } },
        { organization: { $regex: q, $options: 'i' } },
        { bio: { $regex: q, $options: 'i' } }
      ]
    };

    const skip = (page - 1) * limit;

    const experts = await Expert.find(query)
      .sort({ 'rating.average': -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-reviews -__v');

    const total = await Expert.countDocuments(query);

    res.status(200).json({
      success: true,
      count: experts.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: experts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching experts',
      error: error.message
    });
  }
};

/**
 * @desc    Get recommended experts for user
 * @route   GET /api/experts/recommended
 * @access  Private (Farmer)
 */
exports.getRecommendedExperts = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const User = require('../models/User');
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Build recommendation query based on user's farm details
    const query = {
      isActive: true
    };

    const orConditions = [];

    // Match soil type
    if (user.farmDetails?.soilType) {
      orConditions.push({ soilTypes: user.farmDetails.soilType });
    }

    // Match primary crops
    if (user.farmDetails?.primaryCrops && user.farmDetails.primaryCrops.length > 0) {
      orConditions.push({ crops: { $in: user.farmDetails.primaryCrops } });
    }

    // Match location
    if (user.farmDetails?.location?.state) {
      orConditions.push({ 'location.state': user.farmDetails.location.state });
    }

    // Match language
    if (user.preferences?.language) {
      orConditions.push({ languages: user.preferences.language });
    }

    if (orConditions.length > 0) {
      query.$or = orConditions;
    }

    const experts = await Expert.find(query)
      .sort({ 'rating.average': -1, 'stats.totalConsultations': -1 })
      .limit(parseInt(limit))
      .select('-reviews -__v');

    res.status(200).json({
      success: true,
      count: experts.length,
      data: experts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching recommended experts',
      error: error.message
    });
  }
};

/**
 * @desc    Update expert statistics
 * @route   PUT /api/experts/:id/stats
 * @access  Private (System/Admin)
 */
exports.updateStats = async (req, res) => {
  try {
    const { id } = req.params;
    const { statType, increment = 1 } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Update specific stat
    switch (statType) {
      case 'consultation':
        expert.stats.totalConsultations += increment;
        break;
      case 'chat':
        expert.stats.totalChats += increment;
        expert.stats.totalConsultations += increment;
        break;
      case 'call':
        expert.stats.totalCalls += increment;
        expert.stats.totalConsultations += increment;
        break;
      case 'visit':
        expert.stats.totalVisits += increment;
        expert.stats.totalConsultations += increment;
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid stat type'
        });
    }

    await expert.save();

    res.status(200).json({
      success: true,
      message: 'Statistics updated successfully',
      data: expert.stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Get expert statistics
 * @route   GET /api/experts/:id/stats
 * @access  Public
 */
exports.getExpertStats = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    const statistics = {
      profile: {
        name: expert.name,
        designation: expert.designation,
        organization: expert.organization,
        experience: expert.experience.years,
        isVerified: expert.isVerified,
        isFeatured: expert.isFeatured
      },
      rating: expert.rating,
      stats: expert.stats,
      services: {
        chatEnabled: expert.services.chat.enabled,
        phoneCallEnabled: expert.services.phoneCall.enabled,
        visitEnabled: expert.services.visit.enabled
      },
      availability: expert.availability.status
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching expert statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Toggle featured status
 * @route   PUT /api/experts/:id/featured
 * @access  Private (Admin)
 */
exports.toggleFeatured = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    expert.isFeatured = !expert.isFeatured;
    await expert.save();

    res.status(200).json({
      success: true,
      message: `Expert ${expert.isFeatured ? 'featured' : 'unfeatured'} successfully`,
      data: {
        isFeatured: expert.isFeatured
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error toggling featured status',
      error: error.message
    });
  }
};

/**
 * @desc    Verify expert
 * @route   PUT /api/experts/:id/verify
 * @access  Private (Admin)
 */
exports.verifyExpert = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid expert ID'
      });
    }

    const expert = await Expert.findById(id);

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    expert.isVerified = !expert.isVerified;
    await expert.save();

    res.status(200).json({
      success: true,
      message: `Expert ${expert.isVerified ? 'verified' : 'unverified'} successfully`,
      data: {
        isVerified: expert.isVerified
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error verifying expert',
      error: error.message
    });
  }
};

module.exports = exports;
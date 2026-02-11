const Notification = require('../models/Notification');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * @desc    Create new notification
 * @route   POST /api/notifications
 * @access  Private (Admin/System)
 */
exports.createNotification = async (req, res) => {
  try {
    const {
      recipient,
      type,
      title,
      message,
      data,
      action,
      image,
      icon,
      priority,
      channel,
      relatedEntity,
      scheduledFor,
      expiresAt,
      category,
      tags
    } = req.body;

    // Validate required fields
    if (!recipient || !type || !title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Please provide recipient, type, title, and message'
      });
    }

    // Verify recipient exists
    const user = await User.findById(recipient);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Recipient user not found'
      });
    }

    // Create notification
    const notification = await Notification.create({
      recipient,
      type,
      title,
      message,
      data: data || {},
      action,
      image,
      icon,
      priority: priority || 'medium',
      channel: channel || 'push',
      relatedEntity,
      scheduledFor,
      expiresAt,
      category,
      tags: tags || [],
      status: scheduledFor ? 'pending' : 'sent',
      sentAt: scheduledFor ? undefined : Date.now()
    });

    res.status(201).json({
      success: true,
      message: 'Notification created successfully',
      data: notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating notification',
      error: error.message
    });
  }
};

/**
 * @desc    Create bulk notifications
 * @route   POST /api/notifications/bulk
 * @access  Private (Admin/System)
 */
exports.createBulkNotifications = async (req, res) => {
  try {
    const {
      recipients,
      type,
      title,
      message,
      data,
      action,
      image,
      icon,
      priority,
      channel,
      category,
      tags
    } = req.body;

    // Validate required fields
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide recipients array'
      });
    }

    if (!type || !title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Please provide type, title, and message'
      });
    }

    // Create notifications for all recipients
    const notifications = recipients.map(recipientId => ({
      recipient: recipientId,
      type,
      title,
      message,
      data: data || {},
      action,
      image,
      icon,
      priority: priority || 'medium',
      channel: channel || 'push',
      category,
      tags: tags || [],
      status: 'sent',
      sentAt: Date.now()
    }));

    const createdNotifications = await Notification.insertMany(notifications);

    res.status(201).json({
      success: true,
      message: `${createdNotifications.length} notifications created successfully`,
      count: createdNotifications.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating bulk notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Get notifications for logged-in user
 * @route   GET /api/notifications
 * @access  Private
 */
exports.getNotifications = async (req, res) => {
  try {
    const {
      type,
      isRead,
      priority,
      category,
      page = 1,
      limit = 20
    } = req.query;

    // Build query
    const query = { recipient: req.user._id };

    // Filter out expired notifications
    const now = new Date();
    query.$or = [
      { expiresAt: { $exists: false } },
      { expiresAt: null },
      { expiresAt: { $gt: now } }
    ];

    if (type) {
      query.type = type;
    }

    if (isRead !== undefined) {
      query.isRead = isRead === 'true';
    }

    if (priority) {
      query.priority = priority;
    }

    if (category) {
      query.category = category;
    }

    // Pagination
    const skip = (page - 1) * limit;

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-error')
      .lean();

    const total = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    });

    res.status(200).json({
      success: true,
      count: notifications.length,
      total,
      unreadCount,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Get single notification by ID
 * @route   GET /api/notifications/:id
 * @access  Private
 */
exports.getNotificationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID'
      });
    }

    const notification = await Notification.findById(id)
      .populate('recipient', 'name email phoneNumber');

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    // Check if user is the recipient
    if (notification.recipient._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this notification'
      });
    }

    res.status(200).json({
      success: true,
      data: notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notification',
      error: error.message
    });
  }
};

/**
 * @desc    Mark notification as read
 * @route   PUT /api/notifications/:id/read
 * @access  Private
 */
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID'
      });
    }

    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    // Check if user is the recipient
    if (notification.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this notification'
      });
    }

    // Mark as read using the model method
    await notification.markAsRead();

    res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error marking notification as read',
      error: error.message
    });
  }
};

/**
 * @desc    Mark all notifications as read
 * @route   PUT /api/notifications/read-all
 * @access  Private
 */
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      {
        recipient: req.user._id,
        isRead: false
      },
      {
        isRead: true,
        readAt: Date.now(),
        status: 'read'
      }
    );

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      data: {
        modifiedCount: result.modifiedCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error marking all notifications as read',
      error: error.message
    });
  }
};

/**
 * @desc    Delete notification
 * @route   DELETE /api/notifications/:id
 * @access  Private
 */
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID'
      });
    }

    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    // Check if user is the recipient
    if (notification.recipient.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this notification'
      });
    }

    await notification.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting notification',
      error: error.message
    });
  }
};

/**
 * @desc    Delete all read notifications
 * @route   DELETE /api/notifications/clear-read
 * @access  Private
 */
exports.clearReadNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id,
      isRead: true
    });

    res.status(200).json({
      success: true,
      message: 'All read notifications cleared',
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error clearing read notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Delete all notifications
 * @route   DELETE /api/notifications/clear-all
 * @access  Private
 */
exports.clearAllNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id
    });

    res.status(200).json({
      success: true,
      message: 'All notifications cleared',
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error clearing all notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Get unread notifications count
 * @route   GET /api/notifications/unread/count
 * @access  Private
 */
exports.getUnreadCount = async (req, res) => {
  try {
    const now = new Date();
    const count = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    });

    res.status(200).json({
      success: true,
      data: {
        unreadCount: count
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching unread count',
      error: error.message
    });
  }
};

/**
 * @desc    Get notifications by type
 * @route   GET /api/notifications/type/:type
 * @access  Private
 */
exports.getNotificationsByType = async (req, res) => {
  try {
    const { type } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const now = new Date();
    const query = {
      recipient: req.user._id,
      type,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    };

    const skip = (page - 1) * limit;

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Notification.countDocuments(query);

    res.status(200).json({
      success: true,
      count: notifications.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notifications by type',
      error: error.message
    });
  }
};

/**
 * @desc    Get notifications by category
 * @route   GET /api/notifications/category/:category
 * @access  Private
 */
exports.getNotificationsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const now = new Date();
    const query = {
      recipient: req.user._id,
      category,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    };

    const skip = (page - 1) * limit;

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Notification.countDocuments(query);

    res.status(200).json({
      success: true,
      count: notifications.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notifications by category',
      error: error.message
    });
  }
};

/**
 * @desc    Get urgent notifications
 * @route   GET /api/notifications/urgent
 * @access  Private
 */
exports.getUrgentNotifications = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const now = new Date();
    const notifications = await Notification.find({
      recipient: req.user._id,
      priority: 'urgent',
      isRead: false,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      count: notifications.length,
      data: notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching urgent notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Update notification status
 * @route   PUT /api/notifications/:id/status
 * @access  Private (Admin/System)
 */
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, error } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID'
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Please provide status'
      });
    }

    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    notification.status = status;

    if (status === 'sent' && !notification.sentAt) {
      notification.sentAt = Date.now();
    }

    if (status === 'delivered' && !notification.deliveredAt) {
      notification.deliveredAt = Date.now();
    }

    if (status === 'failed' && error) {
      notification.error = {
        code: error.code,
        message: error.message,
        timestamp: Date.now()
      };
    }

    await notification.save();

    res.status(200).json({
      success: true,
      message: 'Notification status updated',
      data: notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating notification status',
      error: error.message
    });
  }
};

/**
 * @desc    Get notification statistics
 * @route   GET /api/notifications/statistics
 * @access  Private
 */
exports.getNotificationStatistics = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();

    const totalNotifications = await Notification.countDocuments({
      recipient: userId
    });

    const unreadNotifications = await Notification.countDocuments({
      recipient: userId,
      isRead: false,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    });

    const urgentNotifications = await Notification.countDocuments({
      recipient: userId,
      priority: 'urgent',
      isRead: false,
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: now } }
      ]
    });

    const notificationsByType = await Notification.aggregate([
      {
        $match: {
          recipient: new mongoose.Types.ObjectId(userId),
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: null },
            { expiresAt: { $gt: now } }
          ]
        }
      },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          unread: {
            $sum: { $cond: ['$isRead', 0, 1] }
          }
        }
      }
    ]);

    const statistics = {
      total: totalNotifications,
      unread: unreadNotifications,
      urgent: urgentNotifications,
      byType: notificationsByType.reduce((acc, item) => {
        acc[item._id] = {
          total: item.count,
          unread: item.unread
        };
        return acc;
      }, {})
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notification statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Get scheduled notifications
 * @route   GET /api/notifications/scheduled
 * @access  Private (Admin)
 */
exports.getScheduledNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const query = {
      status: 'pending',
      scheduledFor: { $exists: true, $ne: null }
    };

    const skip = (page - 1) * limit;

    const notifications = await Notification.find(query)
      .sort({ scheduledFor: 1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('recipient', 'name email phoneNumber')
      .lean();

    const total = await Notification.countDocuments(query);

    res.status(200).json({
      success: true,
      count: notifications.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching scheduled notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Process scheduled notifications (cron job)
 * @route   POST /api/notifications/process-scheduled
 * @access  Private (System)
 */
exports.processScheduledNotifications = async (req, res) => {
  try {
    const now = new Date();

    // Find notifications that are due to be sent
    const dueNotifications = await Notification.find({
      status: 'pending',
      scheduledFor: { $lte: now }
    });

    if (dueNotifications.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No scheduled notifications to process',
        count: 0
      });
    }

    // Update status to sent
    const updatePromises = dueNotifications.map(notification => {
      notification.status = 'sent';
      notification.sentAt = Date.now();
      return notification.save();
    });

    await Promise.all(updatePromises);

    res.status(200).json({
      success: true,
      message: `${dueNotifications.length} scheduled notifications processed`,
      count: dueNotifications.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error processing scheduled notifications',
      error: error.message
    });
  }
};

/**
 * @desc    Clean up expired notifications (cron job)
 * @route   DELETE /api/notifications/cleanup-expired
 * @access  Private (System)
 */
exports.cleanupExpiredNotifications = async (req, res) => {
  try {
    const now = new Date();

    const result = await Notification.deleteMany({
      expiresAt: { $lt: now }
    });

    res.status(200).json({
      success: true,
      message: `${result.deletedCount} expired notifications cleaned up`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error cleaning up expired notifications',
      error: error.message
    });
  }
};

module.exports = exports;
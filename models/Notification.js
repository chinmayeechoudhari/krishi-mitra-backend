const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  // Recipient
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Notification Type
  type: {
    type: String,
    enum: [
      'crop-update',
      'disease-alert',
      'price-update',
      'weather-alert',
      'expert-reply',
      'community-answer',
      'consultation-scheduled',
      'consultation-reminder',
      'payment-success',
      'payment-failed',
      'news',
      'system',
      'promotional',
      'other'
    ],
    required: true
  },

  // Title and Message
  title: {
    type: String,
    required: true
  },

  message: {
    type: String,
    required: true
  },

  // Rich Content
  data: {
    type: mongoose.Schema.Types.Mixed
  },

  // Action Details
  action: {
    type: {
      type: String,
      enum: ['navigate', 'open-url', 'none']
    },
    route: String,
    params: mongoose.Schema.Types.Mixed,
    url: String
  },

  // Media
  image: {
    type: String
  },

  icon: {
    type: String
  },

  // Priority
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },

  // Status
  status: {
    type: String,
    enum: ['pending', 'sent', 'delivered', 'read', 'failed'],
    default: 'pending'
  },

  // Read Status
  isRead: {
    type: Boolean,
    default: false
  },

  readAt: {
    type: Date
  },

  // Delivery Status
  sentAt: {
    type: Date
  },

  deliveredAt: {
    type: Date
  },

  // Channel
  channel: {
    type: String,
    enum: ['push', 'sms', 'email', 'in-app'],
    default: 'push'
  },

  // Related Entity
  relatedEntity: {
    entityType: {
      type: String,
      enum: ['crop', 'consultation', 'community-post', 'news', 'disease', 'market-price']
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId
    }
  },

  // Scheduling
  scheduledFor: {
    type: Date
  },

  // Expiry
  expiresAt: {
    type: Date
  },

  // Error Info (if failed)
  error: {
    code: String,
    message: String,
    timestamp: Date
  },

  // Grouping
  category: {
    type: String
  },

  tags: [{
    type: String
  }]

}, {
  timestamps: true
});

// Indexes
notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ type: 1, status: 1 });
notificationSchema.index({ scheduledFor: 1, status: 1 });

// Method to mark as read
notificationSchema.methods.markAsRead = function() {
  this.isRead = true;
  this.readAt = new Date();
  this.status = 'read';
  return this.save();
};

module.exports = mongoose.model('Notification', notificationSchema);

const mongoose = require('mongoose');

const newsSchema = new mongoose.Schema({
  // News Details
  title: {
    type: String,
    required: true,
    trim: true
  },

  content: {
    type: String,
    required: true
  },

  summary: {
    type: String,
    maxlength: 500
  },

  // News Type
  newsType: {
    type: String,
    enum: [
      'price-update',
      'disease-alert',
      'weather-alert',
      'policy-update',
      'market-trend',
      'technology',
      'success-story',
      'general'
    ],
    required: true
  },

  // Category
  category: {
    type: String,
    enum: ['crop-prices', 'disease-outbreak', 'weather', 'government-schemes', 'market', 'technology', 'tips', 'general'],
    required: true
  },

  // Media
  media: [{
    type: {
      type: String,
      enum: ['image', 'video', 'document']
    },
    url: {
      type: String,
      required: true
    },
    thumbnail: String,
    caption: String
  }],

  featuredImage: {
    type: String
  },

  // Related Information
  relatedCrops: [{
    type: String
  }],

  affectedRegions: [{
    state: String,
    districts: [String]
  }],

  // Price Updates (if newsType is price-update)
  priceUpdate: {
    crop: String,
    previousPrice: Number,
    currentPrice: Number,
    priceChange: Number,
    priceChangePercentage: Number,
    unit: {
      type: String,
      enum: ['per-quintal', 'per-kg', 'per-ton']
    },
    mandi: String,
    updateDate: Date
  },

  // Disease Alert (if newsType is disease-alert)
  diseaseAlert: {
    diseaseName: String,
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    },
    affectedCrops: [String],
    symptoms: [String],
    preventiveMeasures: [String],
    treatment: String,
    spreadRate: String,
    affectedAreas: [String]
  },

  // Weather Information
  weatherInfo: {
    weatherType: {
      type: String,
      enum: ['rain', 'drought', 'flood', 'hailstorm', 'cyclone', 'heatwave', 'cold-wave']
    },
    expectedDate: Date,
    duration: String,
    intensity: String,
    advisory: String
  },

  // Source
  source: {
    name: String,
    url: String,
    publishedDate: Date
  },

  // Priority
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },

  // Visibility
  isPublished: {
    type: Boolean,
    default: false
  },

  publishedAt: {
    type: Date
  },

  expiresAt: {
    type: Date
  },

  // Engagement
  views: {
    type: Number,
    default: 0
  },

  viewedBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    viewedAt: {
      type: Date,
      default: Date.now
    }
  }],

  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  bookmarkedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  shares: {
    type: Number,
    default: 0
  },

  // Comments
  comments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    text: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Tags
  tags: [{
    type: String
  }],

  // Language
  language: {
    type: String,
    default: 'en'
  },

  // Translations
  translations: [{
    language: String,
    title: String,
    content: String,
    summary: String
  }],

  // Author/Admin
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  },

  // Push Notification
  notificationSent: {
    type: Boolean,
    default: false
  },

  notificationSentAt: Date,

  // SEO
  seoMeta: {
    keywords: [String],
    description: String
  }

}, {
  timestamps: true
});

// Virtual for like count
newsSchema.virtual('likesCount').get(function() {
  return this.likes ? this.likes.length : 0;
});

// Virtual for bookmark count
newsSchema.virtual('bookmarksCount').get(function() {
  return this.bookmarkedBy ? this.bookmarkedBy.length : 0;
});

// Method to check if news is active
newsSchema.methods.isActive = function() {
  const now = new Date();
  return this.isPublished && 
         this.publishedAt <= now && 
         (!this.expiresAt || this.expiresAt > now);
};

// Indexes
newsSchema.index({ newsType: 1, isPublished: 1 });
newsSchema.index({ relatedCrops: 1 });
newsSchema.index({ 'affectedRegions.state': 1 });
newsSchema.index({ priority: 1, publishedAt: -1 });
newsSchema.index({ createdAt: -1 });

module.exports = mongoose.model('News', newsSchema);

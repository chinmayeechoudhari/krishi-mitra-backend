const mongoose = require('mongoose');

const communityPostSchema = new mongoose.Schema({
  // Author
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Post Type
  postType: {
    type: String,
    enum: ['question', 'answer', 'discussion', 'tip', 'experience'],
    required: true
  },

  // Question Details (if type is question)
  question: {
    title: {
      type: String,
      trim: true
    },
    description: {
      type: String
    },
    tags: [{
      type: String
    }],
    isResolved: {
      type: Boolean,
      default: false
    },
    acceptedAnswer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityPost'
    }
  },

  // Answer Details (if type is answer)
  parentQuestion: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CommunityPost'
  },

  // Content
  content: {
    text: {
      type: String,
      required: true
    },
    media: [{
      type: {
        type: String,
        enum: ['image', 'voice', 'video']
      },
      url: {
        type: String,
        required: true
      },
      thumbnail: String,
      duration: Number // for voice/video in seconds
    }]
  },

  // Filtering Parameters (for matching farmers)
  filterCriteria: {
    cropType: String,
    soilType: {
      type: String,
      enum: ['alluvial', 'black', 'red', 'laterite', 'desert', 'mountain', 'clay', 'loamy', 'sandy']
    },
    region: {
      state: String,
      district: String
    },
    weatherCondition: String
  },

  // Engagement
  likes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    likedAt: {
      type: Date,
      default: Date.now
    }
  }],

  comments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    text: String,
    createdAt: {
      type: Date,
      default: Date.now
    },
    likes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  }],

  // Answers Count (for questions)
  answersCount: {
    type: Number,
    default: 0
  },

  // Views
  views: {
    type: Number,
    default: 0
  },

  viewedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  // Helpful/Rating
  helpfulCount: {
    type: Number,
    default: 0
  },

  markedHelpfulBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  // Moderation
  isReported: {
    type: Boolean,
    default: false
  },

  reports: [{
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    reportedAt: {
      type: Date,
      default: Date.now
    }
  }],

  isActive: {
    type: Boolean,
    default: true
  },

  isPinned: {
    type: Boolean,
    default: false
  },

  // Language
  language: {
    type: String,
    default: 'en'
  }

}, {
  timestamps: true
});

// Virtual for like count
communityPostSchema.virtual('likesCount').get(function() {
  return this.likes ? this.likes.length : 0;
});

// Virtual for comment count
communityPostSchema.virtual('commentsCount').get(function() {
  return this.comments ? this.comments.length : 0;
});

// Method to check if user has liked
communityPostSchema.methods.hasUserLiked = function(userId) {
  return this.likes.some(like => like.user.toString() === userId.toString());
};

// Method to toggle like
communityPostSchema.methods.toggleLike = function(userId) {
  const likeIndex = this.likes.findIndex(like => like.user.toString() === userId.toString());
  
  if (likeIndex > -1) {
    this.likes.splice(likeIndex, 1);
    return false; // unliked
  } else {
    this.likes.push({ user: userId });
    return true; // liked
  }
};

// Indexes for better query performance
communityPostSchema.index({ author: 1 });
communityPostSchema.index({ postType: 1 });
communityPostSchema.index({ 'filterCriteria.cropType': 1 });
communityPostSchema.index({ 'filterCriteria.soilType': 1 });
communityPostSchema.index({ createdAt: -1 });
communityPostSchema.index({ 'question.isResolved': 1 });

module.exports = mongoose.model('CommunityPost', communityPostSchema);

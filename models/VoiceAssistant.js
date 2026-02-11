const mongoose = require('mongoose');

const voiceAssistantSchema = new mongoose.Schema({
  // User Reference
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Session Information
  sessionId: {
    type: String,
    required: true,
    unique: true
  },

  // Interaction Type
  interactionType: {
    type: String,
    enum: ['voice', 'text'],
    required: true
  },

  // Input
  input: {
    audioUrl: String,
    audioTranscript: String,
    text: String,
    language: {
      type: String,
      default: 'en'
    },
    duration: Number // in seconds
  },

  // Processing
  processing: {
    intent: String,
    entities: mongoose.Schema.Types.Mixed,
    confidence: Number,
    nlpProvider: {
      type: String,
      enum: ['dialogflow', 'rasa', 'custom', 'openai']
    }
  },

  // Action Performed
  action: {
    type: {
      type: String,
      enum: [
        'add-crop',
        'update-crop',
        'query-crop-status',
        'add-problem',
        'get-market-price',
        'get-weather',
        'get-news',
        'ask-expert',
        'community-post',
        'general-query',
        'navigation',
        'other'
      ]
    },
    details: mongoose.Schema.Types.Mixed,
    success: {
      type: Boolean,
      default: true
    },
    result: mongoose.Schema.Types.Mixed
  },

  // Response
  response: {
    text: String,
    audioUrl: String,
    ttsProvider: {
      type: String,
      enum: ['google', 'aws-polly', 'azure', 'custom']
    },
    language: String
  },

  // Related Entities
  relatedEntities: [{
    entityType: {
      type: String,
      enum: ['crop', 'consultation', 'community-post', 'news', 'market-price']
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId
    }
  }],

  // Conversation Context
  context: {
    previousInteraction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VoiceAssistant'
    },
    conversationTopic: String,
    contextData: mongoose.Schema.Types.Mixed
  },

  // Performance Metrics
  metrics: {
    processingTime: Number, // in milliseconds
    responseTime: Number, // in milliseconds
    apiCalls: Number
  },

  // User Feedback
  feedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    wasHelpful: Boolean,
    comment: String,
    feedbackDate: Date
  },

  // Error Handling
  error: {
    occurred: {
      type: Boolean,
      default: false
    },
    errorType: String,
    errorMessage: String,
    errorStack: String
  },

  // Device Information
  deviceInfo: {
    platform: {
      type: String,
      enum: ['android', 'ios', 'web']
    },
    deviceId: String,
    appVersion: String
  },

  // Location (if relevant)
  location: {
    latitude: Number,
    longitude: Number,
    accuracy: Number
  }

}, {
  timestamps: true
});

// Index for session and user queries
voiceAssistantSchema.index({ user: 1, createdAt: -1 });
voiceAssistantSchema.index({ sessionId: 1 });
voiceAssistantSchema.index({ 'action.type': 1 });

// Method to calculate average response time for user
voiceAssistantSchema.statics.getAverageResponseTime = async function(userId) {
  const result = await this.aggregate([
    { $match: { user: userId } },
    { $group: {
      _id: null,
      avgResponseTime: { $avg: '$metrics.responseTime' }
    }}
  ]);
  
  return result.length > 0 ? result[0].avgResponseTime : 0;
};

module.exports = mongoose.model('VoiceAssistant', voiceAssistantSchema);

const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema({
  // Participants
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  expert: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Expert',
    required: true
  },

  // Consultation Type
  consultationType: {
    type: String,
    enum: ['chat', 'phone-call', 'visit'],
    required: true
  },

  // Status
  status: {
    type: String,
    enum: ['requested', 'accepted', 'in-progress', 'completed', 'cancelled', 'rejected'],
    default: 'requested'
  },

  // Scheduling
  scheduledDate: {
    type: Date
  },

  scheduledTime: {
    from: String,
    to: String
  },

  // Duration
  duration: {
    type: Number, // in minutes
    default: 0
  },

  freeMinutesUsed: {
    type: Number,
    default: 0
  },

  paidMinutes: {
    type: Number,
    default: 0
  },

  // Chat Details
  messages: [{
    sender: {
      type: String,
      enum: ['farmer', 'expert'],
      required: true
    },
    messageType: {
      type: String,
      enum: ['text', 'image', 'voice', 'document'],
      default: 'text'
    },
    content: {
      type: String
    },
    media: {
      url: String,
      thumbnail: String,
      duration: Number
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    isRead: {
      type: Boolean,
      default: false
    }
  }],

  // Phone Call Details
  callDetails: {
    startTime: Date,
    endTime: Date,
    actualDuration: Number, // in minutes
    callRecording: String, // URL if recorded
    callQuality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    }
  },

  // Visit Details
  visitDetails: {
    address: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    distance: Number, // in km
    visitDate: Date,
    actualVisitDate: Date,
    visitDuration: Number, // in minutes
    visitReport: String,
    visitPhotos: [{
      url: String,
      thumbnail: String,
      caption: String
    }]
  },

  // Problem/Query Description
  problem: {
    title: {
      type: String,
      required: true
    },
    description: String,
    category: {
      type: String,
      enum: ['crop-disease', 'pest-control', 'soil-management', 'irrigation', 'harvesting', 'market-advice', 'general', 'other']
    },
    relatedCrop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop'
    },
    media: [{
      type: {
        type: String,
        enum: ['image', 'voice', 'document']
      },
      url: String,
      thumbnail: String
    }],
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    }
  },

  // Solution/Advice
  solution: {
    summary: String,
    detailedAdvice: String,
    recommendations: [{
      type: String
    }],
    prescribedProducts: [{
      productName: String,
      dosage: String,
      frequency: String,
      duration: String,
      estimatedCost: Number
    }],
    followUpRequired: {
      type: Boolean,
      default: false
    },
    followUpDate: Date,
    documents: [{
      name: String,
      url: String,
      type: String
    }]
  },

  // Payment Details
  payment: {
    amount: {
      type: Number,
      default: 0
    },
    isPaid: {
      type: Boolean,
      default: false
    },
    paymentMethod: {
      type: String,
      enum: ['free', 'wallet', 'upi', 'card', 'net-banking']
    },
    transactionId: String,
    paidAt: Date
  },

  // Rating and Feedback
  farmerRating: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    feedback: String,
    ratedAt: Date
  },

  expertRating: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    feedback: String,
    ratedAt: Date
  },

  // Notes
  farmerNotes: String,
  expertNotes: String,

  // Cancellation
  cancellation: {
    cancelledBy: {
      type: String,
      enum: ['farmer', 'expert', 'system']
    },
    reason: String,
    cancelledAt: Date,
    refundAmount: Number,
    refundStatus: {
      type: String,
      enum: ['pending', 'processed', 'completed']
    }
  },

  // Follow-up
  isFollowUp: {
    type: Boolean,
    default: false
  },

  parentConsultation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation'
  },

  followUpConsultations: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Consultation'
  }]

}, {
  timestamps: true
});

// Method to calculate total cost
consultationSchema.methods.calculateCost = function() {
  const expert = this.expert;
  let cost = 0;

  if (this.consultationType === 'chat') {
    const paidMinutes = Math.max(0, this.duration - (expert.services.chat.freeMinutes || 1));
    cost = paidMinutes * (expert.services.chat.ratePerMinute || 0);
  } else if (this.consultationType === 'phone-call') {
    cost = this.duration * (expert.services.phoneCall.ratePerMinute || 0);
  } else if (this.consultationType === 'visit') {
    cost = (expert.services.visit.baseCharge || 0) + 
           (this.visitDetails.distance || 0) * (expert.services.visit.perKmCharge || 0);
  }

  this.payment.amount = cost;
  return cost;
};

// Indexes
consultationSchema.index({ farmer: 1, status: 1 });
consultationSchema.index({ expert: 1, status: 1 });
consultationSchema.index({ scheduledDate: 1 });
consultationSchema.index({ consultationType: 1 });

module.exports = mongoose.model('Consultation', consultationSchema);

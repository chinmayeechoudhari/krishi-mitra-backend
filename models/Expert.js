const mongoose = require('mongoose');

const expertSchema = new mongoose.Schema({
  // Basic Details
  name: {
    type: String,
    required: [true, 'Expert name is required'],
    trim: true
  },
  
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },

  phoneNumber: {
    type: String,
    required: true
  },

  profileImage: {
    type: String
  },

  // Expertise
  specialization: [{
    type: String,
    required: true
  }],

  crops: [{
    type: String
  }],

  soilTypes: [{
    type: String,
    enum: ['alluvial', 'black', 'red', 'laterite', 'desert', 'mountain', 'clay', 'loamy', 'sandy']
  }],

  // Qualifications
  qualifications: [{
    degree: String,
    institution: String,
    year: Number
  }],

  experience: {
    years: {
      type: Number,
      required: true
    },
    description: String
  },

  // Professional Details
  designation: {
    type: String
  },

  organization: {
    type: String
  },

  certifications: [{
    name: String,
    issuedBy: String,
    issuedDate: Date,
    certificate: String // URL
  }],

  // Languages Spoken
  languages: [{
    type: String,
    required: true
  }],

  // Availability
  availability: {
    status: {
      type: String,
      enum: ['available', 'busy', 'offline'],
      default: 'available'
    },
    schedule: [{
      day: {
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      },
      timeSlots: [{
        from: String,
        to: String
      }]
    }]
  },

  // Service Types
  services: {
    chat: {
      enabled: {
        type: Boolean,
        default: true
      },
      freeMinutes: {
        type: Number,
        default: 1
      },
      ratePerMinute: {
        type: Number,
        default: 0
      }
    },
    phoneCall: {
      enabled: {
        type: Boolean,
        default: true
      },
      isPremium: {
        type: Boolean,
        default: true
      },
      ratePerMinute: Number
    },
    visit: {
      enabled: {
        type: Boolean,
        default: true
      },
      isPremium: {
        type: Boolean,
        default: true
      },
      baseCharge: Number,
      perKmCharge: Number,
      maxDistance: Number // in km
    }
  },

  // Location
  location: {
    address: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    state: String,
    district: String,
    pincode: String,
    serviceAreas: [{
      type: String
    }]
  },

  // Ratings and Reviews
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0
    }
  },

  reviews: [{
    farmer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true
    },
    comment: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Statistics
  stats: {
    totalConsultations: {
      type: Number,
      default: 0
    },
    totalChats: {
      type: Number,
      default: 0
    },
    totalCalls: {
      type: Number,
      default: 0
    },
    totalVisits: {
      type: Number,
      default: 0
    },
    responseTime: {
      type: Number, // in minutes
      default: 0
    },
    successRate: {
      type: Number, // percentage
      default: 0
    }
  },

  // Featured/Premium Expert
  isFeatured: {
    type: Boolean,
    default: false
  },

  isPremiumExpert: {
    type: Boolean,
    default: false
  },

  // Account Status
  isVerified: {
    type: Boolean,
    default: false
  },

  isActive: {
    type: Boolean,
    default: true
  },

  // Bio
  bio: {
    type: String,
    maxlength: 500
  },

  // Social Links
  socialLinks: {
    website: String,
    linkedin: String,
    youtube: String,
    twitter: String
  }

}, {
  timestamps: true
});

// Method to calculate average rating
expertSchema.methods.calculateAverageRating = function() {
  if (this.reviews.length === 0) {
    this.rating.average = 0;
    this.rating.count = 0;
    return;
  }

  const sum = this.reviews.reduce((acc, review) => acc + review.rating, 0);
  this.rating.average = (sum / this.reviews.length).toFixed(1);
  this.rating.count = this.reviews.length;
};

// Indexes
expertSchema.index({ 'location.state': 1, 'location.district': 1 });
expertSchema.index({ specialization: 1 });
expertSchema.index({ crops: 1 });
expertSchema.index({ 'rating.average': -1 });
expertSchema.index({ isFeatured: 1, isPremiumExpert: 1 });

module.exports = mongoose.model('Expert', expertSchema);

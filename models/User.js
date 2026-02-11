const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Basic Details
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  phoneNumber: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true,
    match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit phone number']
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false
  },
  
  // Farm Details
  farmDetails: {
    landSize: {
      value: {
        type: Number,
        required: true
      },
      unit: {
        type: String,
        enum: ['acre', 'hectare', 'bigha'],
        default: 'acre'
      }
    },
    location: {
      address: String,
      coordinates: {
        latitude: Number,
        longitude: Number
      },
      state: String,
      district: String,
      pincode: String
    },
    soilType: {
      type: String,
      enum: ['alluvial', 'black', 'red', 'laterite', 'desert', 'mountain', 'clay', 'loamy', 'sandy'],
      required: true
    },
    waterResources: [{
      type: String,
      enum: ['borewell', 'canal', 'river', 'pond', 'rainwater', 'drip-irrigation', 'sprinkler']
    }],
    electricityTiming: {
      hoursPerDay: {
        type: Number,
        min: 0,
        max: 24
      },
      timeSlots: [{
        from: String,
        to: String
      }]
    },
    primaryCrops: [{
      type: String
    }]
  },

  // Animal Details
  animals: [{
    animalName: {
      type: String,
      required: true,
      enum: ['cow', 'buffalo', 'goat', 'sheep', 'poultry', 'pig', 'horse', 'other']
    },
    numberOfAnimals: {
      type: Number,
      required: true,
      min: 0
    },
    averageAge: {
      value: Number,
      unit: {
        type: String,
        enum: ['months', 'years'],
        default: 'years'
      }
    }
  }],

  // User Preferences
  preferences: {
    language: {
      type: String,
      default: 'en',
      enum: ['en', 'hi', 'mr', 'ta', 'te', 'kn', 'gu', 'pa', 'bn', 'ml', 'or']
    },
    notifications: {
      email: {
        type: Boolean,
        default: true
      },
      sms: {
        type: Boolean,
        default: true
      },
      push: {
        type: Boolean,
        default: true
      }
    }
  },

  // Premium Features
  isPremium: {
    type: Boolean,
    default: false
  },
  premiumExpiresAt: {
    type: Date
  },

  // Profile
  profileImage: {
    type: String
  },
  
  // Stats
  totalProfit: {
    type: Number,
    default: 0
  },

  // Account Status
  isActive: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationOTP: {
    type: String,
    select: false
  },
  verificationOTPExpires: {
    type: Date,
    select: false
  },

  // Reset Password
  resetPasswordToken: String,
  resetPasswordExpires: Date,

  // Timestamps
  lastLogin: {
    type: Date
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Generate OTP
userSchema.methods.generateOTP = function() {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.verificationOTP = otp;
  this.verificationOTPExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  return otp;
};

module.exports = mongoose.model('User', userSchema);

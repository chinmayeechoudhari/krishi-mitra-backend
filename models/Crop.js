const mongoose = require('mongoose');

const cropSchema = new mongoose.Schema({
  // Farmer Reference
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Basic Crop Details
  cropName: {
    type: String,
    required: [true, 'Crop name is required'],
    trim: true
  },
  
  // Land Details
  landAllocated: {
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

  totalSaplings: {
    type: Number,
    required: true,
    min: 0
  },

  // Current Status
  currentStage: {
    type: String,
    enum: [
      'pre-sowing',
      'germination',
      'seedling-establishment',
      'vegetative-growth',
      'flowering',
      'fruit-grain-formation',
      'physiological-maturity',
      'harvested'
    ],
    default: 'pre-sowing'
  },

  currentHealth: {
    type: String,
    enum: ['excellent', 'good', 'fair', 'poor', 'critical'],
    default: 'good'
  },

  overallRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },

  // Timeline
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  
  expectedHarvestDate: {
    type: Date
  },

  actualHarvestDate: {
    type: Date
  },

  totalDuration: {
    type: Number, // in days
    required: true
  },

  daysCompleted: {
    type: Number,
    default: 0
  },

  // Phases Details
  phases: [{
    phaseName: {
      type: String,
      enum: [
        'pre-sowing',
        'germination',
        'seedling-establishment',
        'vegetative-growth',
        'flowering',
        'fruit-grain-formation',
        'physiological-maturity'
      ],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed'],
      default: 'pending'
    },
    startDate: Date,
    endDate: Date,
    duration: Number, // in days
    
    // Problems and Solutions
    problems: [{
      description: String,
      identifiedDate: {
        type: Date,
        default: Date.now
      },
      media: [{
        type: {
          type: String,
          enum: ['photo', 'voice', 'text']
        },
        url: String,
        thumbnail: String
      }],
      severity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical'],
        default: 'medium'
      },
      solution: {
        description: String,
        appliedDate: Date,
        resolvedDate: Date,
        effectiveness: {
          type: String,
          enum: ['not-effective', 'partially-effective', 'effective', 'very-effective']
        }
      },
      isResolved: {
        type: Boolean,
        default: false
      }
    }],

    overallResult: {
      type: String,
      enum: ['excellent', 'good', 'satisfactory', 'poor', 'failed']
    },
    
    phaseRating: {
      type: Number,
      min: 0,
      max: 5
    },

    notes: String
  }],

  // Current Crop Condition
  currentCondition: [{
    photo: String,
    thumbnail: String,
    capturedDate: {
      type: Date,
      default: Date.now
    },
    notes: String,
    healthScore: Number
  }],

  // Financial Details
  expenses: [{
    category: {
      type: String,
      enum: ['seeds', 'fertilizers', 'pesticides', 'irrigation', 'labor', 'machinery', 'other']
    },
    amount: Number,
    date: Date,
    description: String,
    receipt: String
  }],

  expectedRevenue: {
    type: Number
  },

  actualRevenue: {
    type: Number
  },

  profit: {
    type: Number
  },

  // Harvest Details
  harvestDetails: {
    yield: {
      value: Number,
      unit: {
        type: String,
        enum: ['kg', 'quintal', 'ton', 'bags']
      }
    },
    quality: {
      type: String,
      enum: ['premium', 'good', 'average', 'below-average']
    },
    soldTo: String,
    pricePerUnit: Number,
    totalAmount: Number,
    soldDate: Date
  },

  // Weather Impact
  weatherEvents: [{
    eventType: {
      type: String,
      enum: ['rain', 'drought', 'flood', 'hailstorm', 'frost', 'heatwave']
    },
    date: Date,
    impact: {
      type: String,
      enum: ['positive', 'neutral', 'negative', 'severe']
    },
    description: String
  }],

  // Status
  isActive: {
    type: Boolean,
    default: true
  },

  completionStatus: {
    type: String,
    enum: ['in-progress', 'completed', 'abandoned'],
    default: 'in-progress'
  }

}, {
  timestamps: true
});

// Virtual for progress percentage
cropSchema.virtual('progressPercentage').get(function() {
  if (this.totalDuration > 0) {
    return Math.min((this.daysCompleted / this.totalDuration) * 100, 100);
  }
  return 0;
});

// Virtual for total expenses
cropSchema.virtual('totalExpenses').get(function() {
  return this.expenses.reduce((total, expense) => total + (expense.amount || 0), 0);
});

// Method to update current phase
cropSchema.methods.updateCurrentPhase = function() {
  const currentPhase = this.phases.find(p => p.status === 'in-progress');
  if (currentPhase) {
    this.currentStage = currentPhase.phaseName;
  }
};

// Method to calculate profit
cropSchema.methods.calculateProfit = function() {
  const totalExpenses = this.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const revenue = this.actualRevenue || 0;
  this.profit = revenue - totalExpenses;
  return this.profit;
};

// Index for faster queries
cropSchema.index({ farmer: 1, isActive: 1 });
cropSchema.index({ currentStage: 1 });
cropSchema.index({ cropName: 1 });

module.exports = mongoose.model('Crop', cropSchema);

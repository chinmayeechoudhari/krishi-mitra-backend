const mongoose = require('mongoose');

const marketPriceSchema = new mongoose.Schema({
  // Crop Details
  cropName: {
    type: String,
    required: true,
    trim: true
  },

  variety: {
    type: String
  },

  // Mandi/Market Details
  mandi: {
    name: {
      type: String,
      required: true
    },
    location: {
      state: {
        type: String,
        required: true
      },
      district: String,
      city: String,
      coordinates: {
        latitude: Number,
        longitude: Number
      }
    },
    mandiCode: String
  },

  // Price Information
  price: {
    min: {
      type: Number,
      required: true
    },
    max: {
      type: Number,
      required: true
    },
    modal: {
      type: Number,
      required: true
    },
    unit: {
      type: String,
      enum: ['per-quintal', 'per-kg', 'per-ton', 'per-bag'],
      default: 'per-quintal'
    }
  },

  // Price Trend
  priceChange: {
    daily: {
      value: Number,
      percentage: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    weekly: {
      value: Number,
      percentage: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    monthly: {
      value: Number,
      percentage: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    }
  },

  // Date Information
  date: {
    type: Date,
    required: true,
    default: Date.now
  },

  // Arrival Information
  arrival: {
    quantity: {
      type: Number
    },
    unit: {
      type: String,
      enum: ['quintal', 'ton', 'kg']
    }
  },

  // Quality Grade
  quality: {
    type: String,
    enum: ['FAQ', 'A', 'B', 'C', 'premium', 'standard', 'below-standard']
  },

  // Historical Data Reference
  historicalData: [{
    date: Date,
    modalPrice: Number,
    arrival: Number
  }],

  // Data Source
  source: {
    type: String,
    enum: ['agmarknet', 'government', 'manual', 'api', 'scraper'],
    default: 'manual'
  },

  sourceUrl: String,

  // Verification
  isVerified: {
    type: Boolean,
    default: false
  },

  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  },

  // Status
  isActive: {
    type: Boolean,
    default: true
  }

}, {
  timestamps: true
});

// Compound index for efficient queries
marketPriceSchema.index({ cropName: 1, date: -1 });
marketPriceSchema.index({ 'mandi.location.state': 1, 'mandi.location.district': 1 });
marketPriceSchema.index({ 'mandi.name': 1, cropName: 1, date: -1 });

// Method to calculate price trend
marketPriceSchema.methods.calculateTrend = function(previousPrice) {
  const currentPrice = this.price.modal;
  const change = currentPrice - previousPrice;
  const percentageChange = ((change / previousPrice) * 100).toFixed(2);
  
  return {
    value: change,
    percentage: percentageChange,
    trend: change > 0 ? 'up' : change < 0 ? 'down' : 'stable'
  };
};

module.exports = mongoose.model('MarketPrice', marketPriceSchema);

const mongoose = require('mongoose');

const diseaseSchema = new mongoose.Schema({
  // Disease Information
  diseaseName: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },

  localNames: [{
    language: String,
    name: String
  }],

  scientificName: {
    type: String
  },

  // Classification
  diseaseType: {
    type: String,
    enum: ['fungal', 'bacterial', 'viral', 'pest', 'nutritional-deficiency', 'environmental', 'other'],
    required: true
  },

  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },

  // Affected Crops
  affectedCrops: [{
    type: String,
    required: true
  }],

  // Identification
  symptoms: [{
    stage: {
      type: String,
      enum: ['early', 'mid', 'advanced']
    },
    description: String,
    images: [{
      url: String,
      caption: String
    }]
  }],

  identificationGuide: {
    visualSymptoms: [String],
    affectedPlantParts: [{
      type: String,
      enum: ['leaf', 'stem', 'root', 'flower', 'fruit', 'whole-plant']
    }],
    seasonalOccurrence: [String]
  },

  // Causes
  causes: [{
    type: String
  }],

  spreadingMethod: {
    type: String,
    enum: ['airborne', 'soilborne', 'waterborne', 'insect-vector', 'contact', 'seedborne']
  },

  favorableConditions: {
    temperature: {
      min: Number,
      max: Number,
      unit: {
        type: String,
        default: 'celsius'
      }
    },
    humidity: {
      min: Number,
      max: Number
    },
    rainfall: String,
    soilCondition: String
  },

  // Prevention
  preventiveMeasures: [{
    measure: String,
    timing: String,
    effectiveness: {
      type: String,
      enum: ['low', 'medium', 'high']
    }
  }],

  // Treatment
  treatments: [{
    treatmentType: {
      type: String,
      enum: ['chemical', 'organic', 'biological', 'cultural', 'integrated']
    },
    method: String,
    products: [{
      name: String,
      activeIngredient: String,
      dosage: String,
      applicationMethod: String,
      frequency: String,
      duration: String,
      precautions: [String],
      estimatedCost: Number
    }],
    effectiveness: {
      type: String,
      enum: ['low', 'medium', 'high', 'very-high']
    },
    applicationStage: String,
    notes: String
  }],

  // Impact
  economicImpact: {
    yieldLoss: {
      min: Number,
      max: Number,
      unit: {
        type: String,
        default: 'percentage'
      }
    },
    description: String
  },

  // Images for Detection
  referenceImages: [{
    url: String,
    stage: String,
    description: String,
    plantPart: String
  }],

  // Detection Model Info (for AI)
  mlModelInfo: {
    modelId: String,
    accuracy: Number,
    lastTrained: Date,
    datasetSize: Number
  },

  // Related Diseases
  relatedDiseases: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Disease'
  }],

  // Geographic Distribution
  prevalentRegions: [{
    country: String,
    states: [String],
    districts: [String]
  }],

  // Seasonal Information
  peakSeasons: [{
    type: String,
    enum: ['spring', 'summer', 'monsoon', 'autumn', 'winter']
  }],

  // Research and References
  references: [{
    title: String,
    url: String,
    source: String,
    publishedDate: Date
  }],

  // Expert Notes
  expertNotes: String,

  // Status
  isActive: {
    type: Boolean,
    default: true
  },

  isVerified: {
    type: Boolean,
    default: false
  },

  lastOutbreakDate: Date,

  // Statistics
  reportedCases: {
    type: Number,
    default: 0
  },

  // Content in Multiple Languages
  translations: [{
    language: String,
    diseaseName: String,
    symptoms: [String],
    preventiveMeasures: [String],
    treatments: String
  }]

}, {
  timestamps: true
});

// Indexes
diseaseSchema.index({ diseaseName: 1 });
diseaseSchema.index({ affectedCrops: 1 });
diseaseSchema.index({ diseaseType: 1 });
diseaseSchema.index({ 'prevalentRegions.states': 1 });

module.exports = mongoose.model('Disease', diseaseSchema);

const Disease = require('../models/Disease');
const mongoose = require('mongoose');

/**
 * @desc    Create new disease
 * @route   POST /api/diseases
 * @access  Private (Admin/Expert)
 */
exports.createDisease = async (req, res) => {
  try {
    const {
      diseaseName,
      localNames,
      scientificName,
      diseaseType,
      severity,
      affectedCrops,
      symptoms,
      identificationGuide,
      causes,
      spreadingMethod,
      favorableConditions,
      preventiveMeasures,
      treatments,
      economicImpact,
      referenceImages,
      mlModelInfo,
      relatedDiseases,
      prevalentRegions,
      peakSeasons,
      references,
      expertNotes,
      translations
    } = req.body;

    // Validate required fields
    if (!diseaseName || !diseaseType || !affectedCrops || affectedCrops.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide disease name, type, and affected crops'
      });
    }

    // Check if disease already exists
    const diseaseExists = await Disease.findOne({ 
      diseaseName: new RegExp(`^${diseaseName}$`, 'i') 
    });

    if (diseaseExists) {
      return res.status(400).json({
        success: false,
        message: 'Disease with this name already exists'
      });
    }

    // Create disease
    const disease = await Disease.create({
      diseaseName,
      localNames: localNames || [],
      scientificName,
      diseaseType,
      severity: severity || 'medium',
      affectedCrops,
      symptoms: symptoms || [],
      identificationGuide,
      causes: causes || [],
      spreadingMethod,
      favorableConditions,
      preventiveMeasures: preventiveMeasures || [],
      treatments: treatments || [],
      economicImpact,
      referenceImages: referenceImages || [],
      mlModelInfo,
      relatedDiseases: relatedDiseases || [],
      prevalentRegions: prevalentRegions || [],
      peakSeasons: peakSeasons || [],
      references: references || [],
      expertNotes,
      translations: translations || []
    });

    res.status(201).json({
      success: true,
      message: 'Disease created successfully',
      data: disease
    });
  } catch (error) {
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Disease with this name already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating disease',
      error: error.message
    });
  }
};

/**
 * @desc    Get all diseases with filtering
 * @route   GET /api/diseases
 * @access  Public
 */
exports.getDiseases = async (req, res) => {
  try {
    const {
      diseaseType,
      severity,
      crop,
      state,
      season,
      spreadingMethod,
      search,
      isVerified,
      sortBy = 'name',
      page = 1,
      limit = 20
    } = req.query;

    // Build query
    const query = { isActive: true };

    if (diseaseType) {
      query.diseaseType = diseaseType;
    }

    if (severity) {
      query.severity = severity;
    }

    if (crop) {
      query.affectedCrops = { $in: [new RegExp(crop, 'i')] };
    }

    if (state) {
      query['prevalentRegions.states'] = new RegExp(state, 'i');
    }

    if (season) {
      query.peakSeasons = season;
    }

    if (spreadingMethod) {
      query.spreadingMethod = spreadingMethod;
    }

    if (search) {
      query.$or = [
        { diseaseName: { $regex: search, $options: 'i' } },
        { scientificName: { $regex: search, $options: 'i' } },
        { affectedCrops: { $regex: search, $options: 'i' } },
        { 'localNames.name': { $regex: search, $options: 'i' } }
      ];
    }

    if (isVerified !== undefined) {
      query.isVerified = isVerified === 'true';
    }

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'severity':
        sortOption = { severity: -1, diseaseName: 1 };
        break;
      case 'recent':
        sortOption = { createdAt: -1 };
        break;
      case 'cases':
        sortOption = { reportedCases: -1 };
        break;
      case 'name':
      default:
        sortOption = { diseaseName: 1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const diseases = await Disease.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('relatedDiseases', 'diseaseName diseaseType severity')
      .select('-translations -__v')
      .lean();

    const total = await Disease.countDocuments(query);

    res.status(200).json({
      success: true,
      count: diseases.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching diseases',
      error: error.message
    });
  }
};

/**
 * @desc    Get single disease by ID
 * @route   GET /api/diseases/:id
 * @access  Public
 */
exports.getDiseaseById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id)
      .populate('relatedDiseases', 'diseaseName diseaseType severity affectedCrops');

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    res.status(200).json({
      success: true,
      data: disease
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching disease',
      error: error.message
    });
  }
};

/**
 * @desc    Get disease by name
 * @route   GET /api/diseases/name/:name
 * @access  Public
 */
exports.getDiseaseByName = async (req, res) => {
  try {
    const { name } = req.params;

    const disease = await Disease.findOne({
      diseaseName: new RegExp(`^${name}$`, 'i'),
      isActive: true
    }).populate('relatedDiseases', 'diseaseName diseaseType severity');

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    res.status(200).json({
      success: true,
      data: disease
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching disease',
      error: error.message
    });
  }
};

/**
 * @desc    Update disease
 * @route   PUT /api/diseases/:id
 * @access  Private (Admin/Expert)
 */
exports.updateDisease = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    let disease = await Disease.findById(id);

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    // Update disease
    disease = await Disease.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Disease updated successfully',
      data: disease
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating disease',
      error: error.message
    });
  }
};

/**
 * @desc    Delete disease
 * @route   DELETE /api/diseases/:id
 * @access  Private (Admin)
 */
exports.deleteDisease = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id);

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    // Soft delete
    disease.isActive = false;
    await disease.save();

    res.status(200).json({
      success: true,
      message: 'Disease deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting disease',
      error: error.message
    });
  }
};

/**
 * @desc    Get diseases by crop
 * @route   GET /api/diseases/crop/:cropName
 * @access  Public
 */
exports.getDiseasesByCrop = async (req, res) => {
  try {
    const { cropName } = req.params;
    const { severity, season, page = 1, limit = 20 } = req.query;

    const query = {
      affectedCrops: { $in: [new RegExp(cropName, 'i')] },
      isActive: true
    };

    if (severity) {
      query.severity = severity;
    }

    if (season) {
      query.peakSeasons = season;
    }

    const skip = (page - 1) * limit;

    const diseases = await Disease.find(query)
      .sort({ severity: -1, diseaseName: 1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-translations -referenceImages -mlModelInfo -__v')
      .lean();

    const total = await Disease.countDocuments(query);

    res.status(200).json({
      success: true,
      count: diseases.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching diseases by crop',
      error: error.message
    });
  }
};

/**
 * @desc    Get diseases by region
 * @route   GET /api/diseases/region
 * @access  Public
 */
exports.getDiseasesByRegion = async (req, res) => {
  try {
    const { country, state, district, page = 1, limit = 20 } = req.query;

    if (!state && !country && !district) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one location parameter'
      });
    }

    const query = { isActive: true };

    if (country) {
      query['prevalentRegions.country'] = new RegExp(country, 'i');
    }

    if (state) {
      query['prevalentRegions.states'] = new RegExp(state, 'i');
    }

    if (district) {
      query['prevalentRegions.districts'] = new RegExp(district, 'i');
    }

    const skip = (page - 1) * limit;

    const diseases = await Disease.find(query)
      .sort({ severity: -1, reportedCases: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-translations -referenceImages -mlModelInfo -__v')
      .lean();

    const total = await Disease.countDocuments(query);

    res.status(200).json({
      success: true,
      count: diseases.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching diseases by region',
      error: error.message
    });
  }
};

/**
 * @desc    Search diseases by symptoms
 * @route   POST /api/diseases/search-by-symptoms
 * @access  Public
 */
exports.searchBySymptoms = async (req, res) => {
  try {
    const { symptoms, crop, limit = 10 } = req.body;

    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide symptoms array'
      });
    }

    const query = { isActive: true };

    // Build search query for symptoms
    const symptomRegex = symptoms.map(s => new RegExp(s, 'i'));
    query.$or = [
      { 'symptoms.description': { $in: symptomRegex } },
      { 'identificationGuide.visualSymptoms': { $in: symptomRegex } }
    ];

    if (crop) {
      query.affectedCrops = { $in: [new RegExp(crop, 'i')] };
    }

    const diseases = await Disease.find(query)
      .sort({ severity: -1, reportedCases: -1 })
      .limit(parseInt(limit))
      .select('diseaseName diseaseType severity symptoms preventiveMeasures treatments affectedCrops')
      .lean();

    res.status(200).json({
      success: true,
      count: diseases.length,
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching diseases by symptoms',
      error: error.message
    });
  }
};

/**
 * @desc    Get treatment recommendations
 * @route   GET /api/diseases/:id/treatments
 * @access  Public
 */
exports.getTreatments = async (req, res) => {
  try {
    const { id } = req.params;
    const { treatmentType, effectiveness } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id).select('diseaseName treatments');

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    let treatments = disease.treatments;

    // Filter treatments
    if (treatmentType) {
      treatments = treatments.filter(t => t.treatmentType === treatmentType);
    }

    if (effectiveness) {
      treatments = treatments.filter(t => t.effectiveness === effectiveness);
    }

    // Sort by effectiveness
    const effectivenessOrder = { 'very-high': 4, 'high': 3, 'medium': 2, 'low': 1 };
    treatments.sort((a, b) => 
      (effectivenessOrder[b.effectiveness] || 0) - (effectivenessOrder[a.effectiveness] || 0)
    );

    res.status(200).json({
      success: true,
      diseaseName: disease.diseaseName,
      count: treatments.length,
      data: treatments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching treatments',
      error: error.message
    });
  }
};

/**
 * @desc    Get preventive measures
 * @route   GET /api/diseases/:id/prevention
 * @access  Public
 */
exports.getPreventiveMeasures = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id)
      .select('diseaseName preventiveMeasures favorableConditions spreadingMethod');

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    // Sort by effectiveness
    const measures = [...disease.preventiveMeasures];
    const effectivenessOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    measures.sort((a, b) => 
      (effectivenessOrder[b.effectiveness] || 0) - (effectivenessOrder[a.effectiveness] || 0)
    );

    res.status(200).json({
      success: true,
      data: {
        diseaseName: disease.diseaseName,
        preventiveMeasures: measures,
        favorableConditions: disease.favorableConditions,
        spreadingMethod: disease.spreadingMethod
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching preventive measures',
      error: error.message
    });
  }
};

/**
 * @desc    Get critical diseases
 * @route   GET /api/diseases/critical
 * @access  Public
 */
exports.getCriticalDiseases = async (req, res) => {
  try {
    const { state, crop, limit = 20 } = req.query;

    const query = {
      isActive: true,
      severity: 'critical'
    };

    if (state) {
      query['prevalentRegions.states'] = new RegExp(state, 'i');
    }

    if (crop) {
      query.affectedCrops = { $in: [new RegExp(crop, 'i')] };
    }

    const diseases = await Disease.find(query)
      .sort({ reportedCases: -1, lastOutbreakDate: -1 })
      .limit(parseInt(limit))
      .select('diseaseName diseaseType affectedCrops symptoms preventiveMeasures economicImpact lastOutbreakDate reportedCases')
      .lean();

    res.status(200).json({
      success: true,
      count: diseases.length,
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching critical diseases',
      error: error.message
    });
  }
};

/**
 * @desc    Report disease case
 * @route   POST /api/diseases/:id/report
 * @access  Private
 */
exports.reportDiseaseCase = async (req, res) => {
  try {
    const { id } = req.params;
    const { location, severity, notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id);

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    // Increment reported cases
    disease.reportedCases += 1;
    disease.lastOutbreakDate = Date.now();

    await disease.save();

    // Here you could also create a separate report record if needed
    // const report = await DiseaseReport.create({ disease: id, location, severity, notes, reportedBy: req.user._id });

    res.status(200).json({
      success: true,
      message: 'Disease case reported successfully',
      data: {
        reportedCases: disease.reportedCases,
        lastOutbreakDate: disease.lastOutbreakDate
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error reporting disease case',
      error: error.message
    });
  }
};

/**
 * @desc    Get seasonal diseases
 * @route   GET /api/diseases/seasonal/:season
 * @access  Public
 */
exports.getSeasonalDiseases = async (req, res) => {
  try {
    const { season } = req.params;
    const { state, crop, limit = 20 } = req.query;

    const query = {
      isActive: true,
      peakSeasons: season
    };

    if (state) {
      query['prevalentRegions.states'] = new RegExp(state, 'i');
    }

    if (crop) {
      query.affectedCrops = { $in: [new RegExp(crop, 'i')] };
    }

    const diseases = await Disease.find(query)
      .sort({ severity: -1, reportedCases: -1 })
      .limit(parseInt(limit))
      .select('diseaseName diseaseType severity affectedCrops symptoms preventiveMeasures')
      .lean();

    res.status(200).json({
      success: true,
      season,
      count: diseases.length,
      data: diseases
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching seasonal diseases',
      error: error.message
    });
  }
};

/**
 * @desc    Verify disease
 * @route   PUT /api/diseases/:id/verify
 * @access  Private (Admin/Expert)
 */
exports.verifyDisease = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid disease ID'
      });
    }

    const disease = await Disease.findById(id);

    if (!disease) {
      return res.status(404).json({
        success: false,
        message: 'Disease not found'
      });
    }

    disease.isVerified = !disease.isVerified;
    await disease.save();

    res.status(200).json({
      success: true,
      message: `Disease ${disease.isVerified ? 'verified' : 'unverified'} successfully`,
      data: {
        isVerified: disease.isVerified
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error verifying disease',
      error: error.message
    });
  }
};

/**
 * @desc    Get disease statistics
 * @route   GET /api/diseases/statistics
 * @access  Public
 */
exports.getDiseaseStatistics = async (req, res) => {
  try {
    const { state, crop } = req.query;

    const query = { isActive: true };

    if (state) {
      query['prevalentRegions.states'] = new RegExp(state, 'i');
    }

    if (crop) {
      query.affectedCrops = { $in: [new RegExp(crop, 'i')] };
    }

    const totalDiseases = await Disease.countDocuments(query);

    const byType = await Disease.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$diseaseType',
          count: { $sum: 1 }
        }
      }
    ]);

    const bySeverity = await Disease.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalReportedCases = await Disease.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          total: { $sum: '$reportedCases' }
        }
      }
    ]);

    const statistics = {
      totalDiseases,
      byType: byType.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      bySeverity: bySeverity.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      totalReportedCases: totalReportedCases.length > 0 ? totalReportedCases[0].total : 0
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching disease statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Get affected crops list
 * @route   GET /api/diseases/affected-crops
 * @access  Public
 */
exports.getAffectedCrops = async (req, res) => {
  try {
    const crops = await Disease.distinct('affectedCrops', { isActive: true });

    res.status(200).json({
      success: true,
      count: crops.length,
      data: crops.sort()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching affected crops',
      error: error.message
    });
  }
};

/**
 * @desc    Identify disease by image (AI integration placeholder)
 * @route   POST /api/diseases/identify
 * @access  Private
 */
exports.identifyDiseaseByImage = async (req, res) => {
  try {
    const { imageUrl, crop } = req.body;

    if (!imageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Please provide image URL'
      });
    }

    // This is a placeholder for AI/ML integration
    // In production, this would call your disease detection model
    
    // For now, return a mock response
    res.status(200).json({
      success: true,
      message: 'Disease identification feature is under development',
      data: {
        note: 'This endpoint will integrate with ML model for disease detection',
        imageUrl,
        crop
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error identifying disease',
      error: error.message
    });
  }
};

module.exports = exports;
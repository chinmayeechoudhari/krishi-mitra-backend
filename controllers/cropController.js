const Crop = require('../models/Crop');
const mongoose = require('mongoose');

/**
 * @desc    Create new crop
 * @route   POST /api/crops
 * @access  Private (Farmer)
 */
exports.createCrop = async (req, res) => {
  try {
    const {
      cropName,
      landAllocated,
      totalSaplings,
      startDate,
      expectedHarvestDate,
      totalDuration,
      phases
    } = req.body;

    // Validate required fields
    if (!cropName || !landAllocated || !totalSaplings || !totalDuration) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields'
      });
    }

    // Create crop
    const crop = await Crop.create({
      farmer: req.user._id, // Assuming user is attached to req via auth middleware
      cropName,
      landAllocated,
      totalSaplings,
      startDate: startDate || Date.now(),
      expectedHarvestDate,
      totalDuration,
      phases: phases || [],
      currentStage: 'pre-sowing',
      currentHealth: 'good'
    });

    res.status(201).json({
      success: true,
      message: 'Crop created successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating crop',
      error: error.message
    });
  }
};

/**
 * @desc    Get all crops for logged-in farmer
 * @route   GET /api/crops
 * @access  Private (Farmer)
 */
exports.getCrops = async (req, res) => {
  try {
    const { status, stage, page = 1, limit = 10 } = req.query;

    // Build query
    const query = { farmer: req.user._id };

    if (status) {
      query.completionStatus = status;
    }

    if (stage) {
      query.currentStage = stage;
    }

    // Pagination
    const skip = (page - 1) * limit;

    const crops = await Crop.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-__v');

    const total = await Crop.countDocuments(query);

    res.status(200).json({
      success: true,
      count: crops.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: crops
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching crops',
      error: error.message
    });
  }
};

/**
 * @desc    Get single crop by ID
 * @route   GET /api/crops/:id
 * @access  Private (Farmer)
 */
exports.getCropById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id).populate('farmer', 'name email phone');

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this crop'
      });
    }

    res.status(200).json({
      success: true,
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching crop',
      error: error.message
    });
  }
};

/**
 * @desc    Update crop
 * @route   PUT /api/crops/:id
 * @access  Private (Farmer)
 */
exports.updateCrop = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    let crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    // Update crop
    crop = await Crop.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Crop updated successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating crop',
      error: error.message
    });
  }
};

/**
 * @desc    Delete crop
 * @route   DELETE /api/crops/:id
 * @access  Private (Farmer)
 */
exports.deleteCrop = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this crop'
      });
    }

    await crop.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Crop deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting crop',
      error: error.message
    });
  }
};

/**
 * @desc    Update crop phase
 * @route   PUT /api/crops/:id/phases/:phaseIndex
 * @access  Private (Farmer)
 */
exports.updatePhase = async (req, res) => {
  try {
    const { id, phaseIndex } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    if (!crop.phases[phaseIndex]) {
      return res.status(404).json({
        success: false,
        message: 'Phase not found'
      });
    }

    // Update phase
    Object.assign(crop.phases[phaseIndex], req.body);
    
    // Update current phase if needed
    crop.updateCurrentPhase();

    await crop.save();

    res.status(200).json({
      success: true,
      message: 'Phase updated successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating phase',
      error: error.message
    });
  }
};

/**
 * @desc    Add problem to phase
 * @route   POST /api/crops/:id/phases/:phaseIndex/problems
 * @access  Private (Farmer)
 */
exports.addProblem = async (req, res) => {
  try {
    const { id, phaseIndex } = req.params;
    const { description, media, severity } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    if (!crop.phases[phaseIndex]) {
      return res.status(404).json({
        success: false,
        message: 'Phase not found'
      });
    }

    // Add problem
    crop.phases[phaseIndex].problems.push({
      description,
      media: media || [],
      severity: severity || 'medium',
      identifiedDate: Date.now()
    });

    await crop.save();

    res.status(201).json({
      success: true,
      message: 'Problem added successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding problem',
      error: error.message
    });
  }
};

/**
 * @desc    Update problem solution
 * @route   PUT /api/crops/:id/phases/:phaseIndex/problems/:problemIndex
 * @access  Private (Farmer)
 */
exports.updateProblemSolution = async (req, res) => {
  try {
    const { id, phaseIndex, problemIndex } = req.params;
    const { solution, isResolved } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    if (!crop.phases[phaseIndex] || !crop.phases[phaseIndex].problems[problemIndex]) {
      return res.status(404).json({
        success: false,
        message: 'Phase or problem not found'
      });
    }

    // Update solution
    if (solution) {
      crop.phases[phaseIndex].problems[problemIndex].solution = solution;
    }

    if (typeof isResolved !== 'undefined') {
      crop.phases[phaseIndex].problems[problemIndex].isResolved = isResolved;
    }

    await crop.save();

    res.status(200).json({
      success: true,
      message: 'Problem solution updated successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating problem solution',
      error: error.message
    });
  }
};

/**
 * @desc    Add expense
 * @route   POST /api/crops/:id/expenses
 * @access  Private (Farmer)
 */
exports.addExpense = async (req, res) => {
  try {
    const { id } = req.params;
    const { category, amount, date, description, receipt } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    if (!category || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Category and amount are required'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    // Add expense
    crop.expenses.push({
      category,
      amount,
      date: date || Date.now(),
      description,
      receipt
    });

    await crop.save();

    res.status(201).json({
      success: true,
      message: 'Expense added successfully',
      data: crop,
      totalExpenses: crop.totalExpenses
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding expense',
      error: error.message
    });
  }
};

/**
 * @desc    Update harvest details
 * @route   PUT /api/crops/:id/harvest
 * @access  Private (Farmer)
 */
exports.updateHarvestDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    // Update harvest details
    crop.harvestDetails = req.body;
    crop.actualHarvestDate = req.body.soldDate || Date.now();
    crop.currentStage = 'harvested';
    crop.completionStatus = 'completed';
    crop.isActive = false;

    // Calculate actual revenue if sold
    if (req.body.totalAmount) {
      crop.actualRevenue = req.body.totalAmount;
      crop.calculateProfit();
    }

    await crop.save();

    res.status(200).json({
      success: true,
      message: 'Harvest details updated successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating harvest details',
      error: error.message
    });
  }
};

/**
 * @desc    Add weather event
 * @route   POST /api/crops/:id/weather-events
 * @access  Private (Farmer)
 */
exports.addWeatherEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { eventType, date, impact, description } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    if (!eventType || !impact) {
      return res.status(400).json({
        success: false,
        message: 'Event type and impact are required'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    // Add weather event
    crop.weatherEvents.push({
      eventType,
      date: date || Date.now(),
      impact,
      description
    });

    await crop.save();

    res.status(201).json({
      success: true,
      message: 'Weather event added successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding weather event',
      error: error.message
    });
  }
};

/**
 * @desc    Add current condition photo
 * @route   POST /api/crops/:id/condition
 * @access  Private (Farmer)
 */
exports.addCurrentCondition = async (req, res) => {
  try {
    const { id } = req.params;
    const { photo, thumbnail, notes, healthScore } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    // Add current condition
    crop.currentCondition.push({
      photo,
      thumbnail,
      notes,
      healthScore,
      capturedDate: Date.now()
    });

    await crop.save();

    res.status(201).json({
      success: true,
      message: 'Current condition added successfully',
      data: crop
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding current condition',
      error: error.message
    });
  }
};

/**
 * @desc    Update crop progress (days completed)
 * @route   PUT /api/crops/:id/progress
 * @access  Private (Farmer)
 */
exports.updateProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const { daysCompleted } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    if (typeof daysCompleted === 'undefined') {
      return res.status(400).json({
        success: false,
        message: 'Days completed is required'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this crop'
      });
    }

    crop.daysCompleted = daysCompleted;
    await crop.save();

    res.status(200).json({
      success: true,
      message: 'Progress updated successfully',
      data: {
        daysCompleted: crop.daysCompleted,
        totalDuration: crop.totalDuration,
        progressPercentage: crop.progressPercentage
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating progress',
      error: error.message
    });
  }
};

/**
 * @desc    Get crop statistics
 * @route   GET /api/crops/:id/statistics
 * @access  Private (Farmer)
 */
exports.getCropStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this crop'
      });
    }

    const statistics = {
      progressPercentage: crop.progressPercentage,
      totalExpenses: crop.totalExpenses,
      profit: crop.profit,
      totalProblems: crop.phases.reduce((sum, phase) => sum + phase.problems.length, 0),
      unresolvedProblems: crop.phases.reduce((sum, phase) => 
        sum + phase.problems.filter(p => !p.isResolved).length, 0
      ),
      criticalProblems: crop.phases.reduce((sum, phase) => 
        sum + phase.problems.filter(p => p.severity === 'critical' && !p.isResolved).length, 0
      ),
      weatherEvents: crop.weatherEvents.length,
      negativeWeatherEvents: crop.weatherEvents.filter(e => 
        e.impact === 'negative' || e.impact === 'severe'
      ).length,
      phasesCompleted: crop.phases.filter(p => p.status === 'completed').length,
      totalPhases: crop.phases.length
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching crop statistics',
      error: error.message
    });
  }
};

/**
 * @desc    Get stage-based guidance for current crop stage
 * @route   GET /api/crops/:id/guidance
 * @access  Private (Farmer)
 */
exports.getStageGuidance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this crop'
      });
    }

    const stageGuidance = {
      'pre-sowing': {
        tasks: [
          'Prepare soil and ensure proper drainage',
          'Test soil pH and nutrient levels',
          'Select quality seeds from certified sources',
          'Plan irrigation system setup'
        ],
        tips: [
          'Optimal soil temperature for most crops: 15-25°C',
          'Remove weeds and debris from field',
          'Apply organic manure 2-3 weeks before sowing'
        ],
        commonIssues: ['Poor soil quality', 'Inadequate drainage', 'Pest infestation in storage'],
        recommendedActions: [
          'Conduct soil testing',
          'Treat seeds with fungicide if needed',
          'Ensure proper field leveling'
        ]
      },
      'germination': {
        tasks: [
          'Maintain optimal moisture levels',
          'Monitor soil temperature',
          'Protect from birds and pests',
          'Ensure adequate light exposure'
        ],
        tips: [
          'Keep soil consistently moist but not waterlogged',
          'Germination typically occurs within 5-10 days',
          'Avoid disturbing the soil during this period'
        ],
        commonIssues: ['Poor germination rate', 'Damping off disease', 'Bird damage'],
        recommendedActions: [
          'Use quality seeds with high germination rate',
          'Apply seed treatment if disease suspected',
          'Use bird netting if necessary'
        ]
      },
      'seedling-establishment': {
        tasks: [
          'Thin out weak seedlings',
          'Begin light fertilization',
          'Monitor for early pests and diseases',
          'Ensure proper spacing'
        ],
        tips: [
          'Seedlings are most vulnerable at this stage',
          'Maintain consistent watering schedule',
          'Protect from extreme weather'
        ],
        commonIssues: ['Damping off', 'Aphid infestation', 'Nutrient deficiency'],
        recommendedActions: [
          'Apply starter fertilizer',
          'Monitor daily for pest activity',
          'Ensure good air circulation'
        ]
      },
      'vegetative-growth': {
        tasks: [
          'Apply nitrogen-rich fertilizers',
          'Regular irrigation as per crop requirements',
          'Weed management',
          'Monitor plant health daily'
        ],
        tips: [
          'This stage determines overall plant vigor',
          'Ensure balanced NPK nutrition',
          'Prune if necessary for better growth'
        ],
        commonIssues: ['Nutrient deficiency', 'Pest attacks', 'Water stress'],
        recommendedActions: [
          'Soil test and adjust fertilizer accordingly',
          'Implement integrated pest management',
          'Maintain optimal soil moisture'
        ]
      },
      'flowering': {
        tasks: [
          'Increase potassium and phosphorus',
          'Ensure adequate pollination',
          'Monitor for flower drop',
          'Maintain consistent moisture'
        ],
        tips: [
          'Critical stage for yield determination',
          'Avoid water stress during flowering',
          'Reduce nitrogen to prevent excessive vegetative growth'
        ],
        commonIssues: ['Flower drop', 'Poor pollination', 'Pest damage to flowers'],
        recommendedActions: [
          'Apply bloom booster fertilizers',
          'Ensure pollinators are active',
          'Protect from extreme temperatures'
        ]
      },
      'fruit-grain-formation': {
        tasks: [
          'Maintain consistent watering',
          'Monitor for fruit/grain diseases',
          'Apply potassium-rich fertilizers',
          'Support heavy fruit-bearing branches'
        ],
        tips: [
          'Yield and quality are determined here',
          'Avoid water stress',
          'Monitor for signs of disease regularly'
        ],
        commonIssues: ['Fruit rot', 'Pest damage', 'Premature dropping'],
        recommendedActions: [
          'Apply fungicides if disease detected',
          'Ensure proper drainage',
          'Provide structural support if needed'
        ]
      },
      'physiological-maturity': {
        tasks: [
          'Reduce watering gradually',
          'Monitor for harvest readiness',
          'Prepare harvesting equipment',
          'Plan post-harvest handling'
        ],
        tips: [
          'Timing of harvest affects quality',
          'Watch for color and texture changes',
          'Harvest during dry weather if possible'
        ],
        commonIssues: ['Over-ripening', 'Bird damage', 'Weather damage'],
        recommendedActions: [
          'Monitor crop daily for optimal harvest time',
          'Use bird deterrents',
          'Have harvest plan ready'
        ]
      },
      'harvested': {
        tasks: [
          'Proper post-harvest handling',
          'Storage or immediate sale',
          'Field cleanup',
          'Soil preparation for next crop'
        ],
        tips: [
          'Handle produce carefully to avoid damage',
          'Proper storage extends shelf life',
          'Clean and maintain equipment'
        ],
        commonIssues: ['Post-harvest losses', 'Market price fluctuations'],
        recommendedActions: [
          'Use proper storage facilities',
          'Grade and sort produce',
          'Plan soil restoration'
        ]
      }
    };

    const guidance = stageGuidance[crop.currentStage] || {
      tasks: [],
      tips: [],
      commonIssues: [],
      recommendedActions: []
    };

    res.status(200).json({
      success: true,
      data: {
        currentStage: crop.currentStage,
        cropName: crop.cropName,
        daysCompleted: crop.daysCompleted,
        totalDuration: crop.totalDuration,
        progressPercentage: crop.progressPercentage,
        guidance
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching stage guidance',
      error: error.message
    });
  }
};

/**
 * @desc    Calculate disease risk based on crop conditions
 * @route   GET /api/crops/:id/disease-risk
 * @access  Private (Farmer)
 */
exports.calculateDiseaseRisk = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid crop ID'
      });
    }

    const crop = await Crop.findById(id);

    if (!crop) {
      return res.status(404).json({
        success: false,
        message: 'Crop not found'
      });
    }

    // Check ownership
    if (crop.farmer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this crop'
      });
    }

    let riskScore = 0;
    const riskFactors = [];

    // Factor 1: Current health status
    const healthScores = {
      'excellent': 0,
      'good': 1,
      'fair': 2,
      'poor': 3,
      'critical': 5
    };
    riskScore += healthScores[crop.currentHealth] || 0;
    if (crop.currentHealth === 'poor' || crop.currentHealth === 'critical') {
      riskFactors.push({
        factor: 'Poor current health',
        severity: 'high',
        description: `Crop health is rated as ${crop.currentHealth}`
      });
    }

    // Factor 2: Unresolved problems
    const unresolvedProblems = crop.phases.reduce((sum, phase) => 
      sum + phase.problems.filter(p => !p.isResolved).length, 0
    );
    riskScore += unresolvedProblems * 0.5;
    if (unresolvedProblems > 0) {
      riskFactors.push({
        factor: 'Unresolved problems',
        severity: unresolvedProblems > 3 ? 'high' : 'medium',
        description: `${unresolvedProblems} problem(s) remain unresolved`
      });
    }

    // Factor 3: Critical problems
    const criticalProblems = crop.phases.reduce((sum, phase) => 
      sum + phase.problems.filter(p => p.severity === 'critical' && !p.isResolved).length, 0
    );
    riskScore += criticalProblems * 2;
    if (criticalProblems > 0) {
      riskFactors.push({
        factor: 'Critical problems detected',
        severity: 'critical',
        description: `${criticalProblems} critical problem(s) need immediate attention`
      });
    }

    // Factor 4: Negative weather events
    const negativeWeatherEvents = crop.weatherEvents.filter(e => 
      e.impact === 'negative' || e.impact === 'severe'
    ).length;
    riskScore += negativeWeatherEvents * 1.5;
    if (negativeWeatherEvents > 0) {
      riskFactors.push({
        factor: 'Adverse weather conditions',
        severity: negativeWeatherEvents > 2 ? 'high' : 'medium',
        description: `${negativeWeatherEvents} negative weather event(s) recorded`
      });
    }

    // Factor 5: Recent severe weather (within last 7 days)
    const recentSevereWeather = crop.weatherEvents.filter(e => {
      const daysSince = (Date.now() - new Date(e.date)) / (1000 * 60 * 60 * 24);
      return e.impact === 'severe' && daysSince <= 7;
    }).length;
    riskScore += recentSevereWeather * 3;
    if (recentSevereWeather > 0) {
      riskFactors.push({
        factor: 'Recent severe weather',
        severity: 'critical',
        description: 'Severe weather event in the last 7 days increases disease risk'
      });
    }

    // Factor 6: Stage-specific risks
    const vulnerableStages = ['seedling-establishment', 'flowering', 'fruit-grain-formation'];
    if (vulnerableStages.includes(crop.currentStage)) {
      riskScore += 1;
      riskFactors.push({
        factor: 'Vulnerable growth stage',
        severity: 'medium',
        description: `${crop.currentStage} is a disease-susceptible stage`
      });
    }

    // Calculate risk level
    let riskLevel = 'low';
    let riskPercentage = Math.min((riskScore / 20) * 100, 100);

    if (riskScore >= 10) {
      riskLevel = 'critical';
    } else if (riskScore >= 7) {
      riskLevel = 'high';
    } else if (riskScore >= 4) {
      riskLevel = 'medium';
    }

    // Generate recommendations
    const recommendations = [];
    
    if (riskLevel === 'critical' || riskLevel === 'high') {
      recommendations.push('Immediate inspection by agricultural expert recommended');
      recommendations.push('Consider preventive fungicide/pesticide application');
      recommendations.push('Increase monitoring frequency to daily');
    }
    
    if (unresolvedProblems > 0) {
      recommendations.push('Address all unresolved problems immediately');
    }
    
    if (crop.currentHealth === 'poor' || crop.currentHealth === 'critical') {
      recommendations.push('Implement corrective measures for crop health');
      recommendations.push('Review and adjust fertilization schedule');
    }
    
    if (negativeWeatherEvents > 0) {
      recommendations.push('Improve drainage if excess water is an issue');
      recommendations.push('Provide protection from extreme weather');
    }

    recommendations.push('Maintain proper spacing and air circulation');
    recommendations.push('Regular removal of diseased plant parts');
    recommendations.push('Follow integrated pest management practices');

    res.status(200).json({
      success: true,
      data: {
        cropName: crop.cropName,
        currentStage: crop.currentStage,
        currentHealth: crop.currentHealth,
        riskAssessment: {
          riskLevel,
          riskScore: riskScore.toFixed(2),
          riskPercentage: riskPercentage.toFixed(2),
          riskFactors,
          recommendations
        },
        summary: {
          totalProblems: crop.phases.reduce((sum, phase) => sum + phase.problems.length, 0),
          unresolvedProblems,
          criticalProblems,
          negativeWeatherEvents,
          recentSevereWeather
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error calculating disease risk',
      error: error.message
    });
  }
};

module.exports = exports;
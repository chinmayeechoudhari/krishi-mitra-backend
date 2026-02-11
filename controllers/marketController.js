const MarketPrice = require('../models/MarketPrice');
const mongoose = require('mongoose');

/**
 * @desc    Create new market price entry
 * @route   POST /api/market-prices
 * @access  Private (Admin)
 */
exports.createMarketPrice = async (req, res) => {
  try {
    const {
      cropName,
      variety,
      mandi,
      price,
      priceChange,
      date,
      arrival,
      quality,
      source,
      sourceUrl,
      isVerified
    } = req.body;

    // Validate required fields
    if (!cropName || !mandi || !price) {
      return res.status(400).json({
        success: false,
        message: 'Please provide crop name, mandi details, and price information'
      });
    }

    if (!mandi.name || !mandi.location || !mandi.location.state) {
      return res.status(400).json({
        success: false,
        message: 'Please provide complete mandi information'
      });
    }

    if (!price.min || !price.max || !price.modal) {
      return res.status(400).json({
        success: false,
        message: 'Please provide min, max, and modal prices'
      });
    }

    // Calculate price trends if historical data exists
    let calculatedPriceChange = priceChange;
    if (!calculatedPriceChange) {
      // Find previous price entry for same crop and mandi
      const previousEntry = await MarketPrice.findOne({
        cropName,
        'mandi.name': mandi.name,
        'mandi.location.state': mandi.location.state,
        date: { $lt: date || new Date() }
      }).sort({ date: -1 });

      if (previousEntry) {
        calculatedPriceChange = {
          daily: calculateTrend(price.modal, previousEntry.price.modal)
        };
      }
    }

    // Create market price entry
    const marketPrice = await MarketPrice.create({
      cropName,
      variety,
      mandi,
      price,
      priceChange: calculatedPriceChange,
      date: date || Date.now(),
      arrival,
      quality,
      source: source || 'manual',
      sourceUrl,
      isVerified: isVerified || false,
      verifiedBy: isVerified ? req.user._id : undefined
    });

    res.status(201).json({
      success: true,
      message: 'Market price entry created successfully',
      data: marketPrice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating market price entry',
      error: error.message
    });
  }
};

// Helper function to calculate trend
const calculateTrend = (currentPrice, previousPrice) => {
  const change = currentPrice - previousPrice;
  const percentageChange = ((change / previousPrice) * 100).toFixed(2);
  
  return {
    value: parseFloat(change.toFixed(2)),
    percentage: parseFloat(percentageChange),
    trend: change > 0 ? 'up' : change < 0 ? 'down' : 'stable'
  };
};

/**
 * @desc    Get market prices with filtering
 * @route   GET /api/market-prices
 * @access  Public
 */
exports.getMarketPrices = async (req, res) => {
  try {
    const {
      cropName,
      variety,
      mandi,
      state,
      district,
      city,
      quality,
      fromDate,
      toDate,
      trend,
      isVerified,
      sortBy = 'recent',
      page = 1,
      limit = 50
    } = req.query;

    // Build query
    const query = { isActive: true };

    if (cropName) {
      query.cropName = new RegExp(cropName, 'i');
    }

    if (variety) {
      query.variety = new RegExp(variety, 'i');
    }

    if (mandi) {
      query['mandi.name'] = new RegExp(mandi, 'i');
    }

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    if (district) {
      query['mandi.location.district'] = new RegExp(district, 'i');
    }

    if (city) {
      query['mandi.location.city'] = new RegExp(city, 'i');
    }

    if (quality) {
      query.quality = quality;
    }

    if (fromDate || toDate) {
      query.date = {};
      if (fromDate) query.date.$gte = new Date(fromDate);
      if (toDate) query.date.$lte = new Date(toDate);
    }

    if (trend) {
      query['priceChange.daily.trend'] = trend;
    }

    if (isVerified !== undefined) {
      query.isVerified = isVerified === 'true';
    }

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'price-high':
        sortOption = { 'price.modal': -1 };
        break;
      case 'price-low':
        sortOption = { 'price.modal': 1 };
        break;
      case 'arrival-high':
        sortOption = { 'arrival.quantity': -1 };
        break;
      case 'recent':
      default:
        sortOption = { date: -1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const prices = await MarketPrice.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .select('-historicalData -__v')
      .lean();

    const total = await MarketPrice.countDocuments(query);

    res.status(200).json({
      success: true,
      count: prices.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: prices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching market prices',
      error: error.message
    });
  }
};

/**
 * @desc    Get single market price by ID
 * @route   GET /api/market-prices/:id
 * @access  Public
 */
exports.getMarketPriceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid market price ID'
      });
    }

    const marketPrice = await MarketPrice.findById(id)
      .populate('verifiedBy', 'name');

    if (!marketPrice) {
      return res.status(404).json({
        success: false,
        message: 'Market price not found'
      });
    }

    res.status(200).json({
      success: true,
      data: marketPrice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching market price',
      error: error.message
    });
  }
};

/**
 * @desc    Update market price
 * @route   PUT /api/market-prices/:id
 * @access  Private (Admin)
 */
exports.updateMarketPrice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid market price ID'
      });
    }

    let marketPrice = await MarketPrice.findById(id);

    if (!marketPrice) {
      return res.status(404).json({
        success: false,
        message: 'Market price not found'
      });
    }

    // Update market price
    marketPrice = await MarketPrice.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Market price updated successfully',
      data: marketPrice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating market price',
      error: error.message
    });
  }
};

/**
 * @desc    Delete market price
 * @route   DELETE /api/market-prices/:id
 * @access  Private (Admin)
 */
exports.deleteMarketPrice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid market price ID'
      });
    }

    const marketPrice = await MarketPrice.findById(id);

    if (!marketPrice) {
      return res.status(404).json({
        success: false,
        message: 'Market price not found'
      });
    }

    // Soft delete
    marketPrice.isActive = false;
    await marketPrice.save();

    res.status(200).json({
      success: true,
      message: 'Market price deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting market price',
      error: error.message
    });
  }
};

/**
 * @desc    Get latest prices for a crop
 * @route   GET /api/market-prices/crop/:cropName/latest
 * @access  Public
 */
exports.getLatestPricesByCrop = async (req, res) => {
  try {
    const { cropName } = req.params;
    const { state, limit = 10 } = req.query;

    const query = {
      cropName: new RegExp(cropName, 'i'),
      isActive: true
    };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    // Get latest entry for each mandi
    const prices = await MarketPrice.aggregate([
      { $match: query },
      { $sort: { date: -1 } },
      {
        $group: {
          _id: {
            mandiName: '$mandi.name',
            state: '$mandi.location.state',
            district: '$mandi.location.district'
          },
          latestEntry: { $first: '$$ROOT' }
        }
      },
      { $replaceRoot: { newRoot: '$latestEntry' } },
      { $sort: { date: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.status(200).json({
      success: true,
      count: prices.length,
      data: prices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching latest prices',
      error: error.message
    });
  }
};

/**
 * @desc    Get price history for a crop in a mandi
 * @route   GET /api/market-prices/history
 * @access  Public
 */
exports.getPriceHistory = async (req, res) => {
  try {
    const { cropName, mandi, state, fromDate, toDate, limit = 30 } = req.query;

    if (!cropName || !mandi) {
      return res.status(400).json({
        success: false,
        message: 'Please provide crop name and mandi name'
      });
    }

    const query = {
      cropName: new RegExp(cropName, 'i'),
      'mandi.name': new RegExp(mandi, 'i'),
      isActive: true
    };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    if (fromDate || toDate) {
      query.date = {};
      if (fromDate) query.date.$gte = new Date(fromDate);
      if (toDate) query.date.$lte = new Date(toDate);
    }

    const prices = await MarketPrice.find(query)
      .sort({ date: -1 })
      .limit(parseInt(limit))
      .select('date price.modal price.min price.max arrival.quantity priceChange')
      .lean();

    // Reverse to get chronological order
    prices.reverse();

    res.status(200).json({
      success: true,
      count: prices.length,
      data: prices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching price history',
      error: error.message
    });
  }
};

/**
 * @desc    Get price comparison across mandis
 * @route   GET /api/market-prices/compare
 * @access  Public
 */
exports.comparePricesAcrossMandis = async (req, res) => {
  try {
    const { cropName, state, date, limit = 20 } = req.query;

    if (!cropName) {
      return res.status(400).json({
        success: false,
        message: 'Please provide crop name'
      });
    }

    const query = {
      cropName: new RegExp(cropName, 'i'),
      isActive: true
    };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    // Get prices from a specific date or latest
    if (date) {
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
      query.date = { $gte: startOfDay, $lte: endOfDay };
    } else {
      // Get latest entries for each mandi
      const prices = await MarketPrice.aggregate([
        { $match: query },
        { $sort: { date: -1 } },
        {
          $group: {
            _id: {
              mandiName: '$mandi.name',
              state: '$mandi.location.state'
            },
            latestEntry: { $first: '$$ROOT' }
          }
        },
        { $replaceRoot: { newRoot: '$latestEntry' } },
        { $sort: { 'price.modal': -1 } },
        { $limit: parseInt(limit) }
      ]);

      return res.status(200).json({
        success: true,
        count: prices.length,
        data: prices
      });
    }

    const prices = await MarketPrice.find(query)
      .sort({ 'price.modal': -1 })
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      count: prices.length,
      data: prices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error comparing prices',
      error: error.message
    });
  }
};

/**
 * @desc    Get average price for a crop
 * @route   GET /api/market-prices/crop/:cropName/average
 * @access  Public
 */
exports.getAveragePriceByCrop = async (req, res) => {
  try {
    const { cropName } = req.params;
    const { state, fromDate, toDate } = req.query;

    const query = {
      cropName: new RegExp(cropName, 'i'),
      isActive: true
    };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    if (fromDate || toDate) {
      query.date = {};
      if (fromDate) query.date.$gte = new Date(fromDate);
      if (toDate) query.date.$lte = new Date(toDate);
    }

    const averageData = await MarketPrice.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          avgModal: { $avg: '$price.modal' },
          avgMin: { $avg: '$price.min' },
          avgMax: { $avg: '$price.max' },
          minPrice: { $min: '$price.modal' },
          maxPrice: { $max: '$price.modal' },
          totalEntries: { $sum: 1 }
        }
      }
    ]);

    if (averageData.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No price data found for this crop'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        cropName,
        averageModalPrice: parseFloat(averageData[0].avgModal.toFixed(2)),
        averageMinPrice: parseFloat(averageData[0].avgMin.toFixed(2)),
        averageMaxPrice: parseFloat(averageData[0].avgMax.toFixed(2)),
        lowestPrice: averageData[0].minPrice,
        highestPrice: averageData[0].maxPrice,
        totalEntries: averageData[0].totalEntries
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error calculating average price',
      error: error.message
    });
  }
};

/**
 * @desc    Get trending crops (based on price changes)
 * @route   GET /api/market-prices/trending
 * @access  Public
 */
exports.getTrendingCrops = async (req, res) => {
  try {
    const { state, trendType = 'up', limit = 10 } = req.query;

    const query = {
      isActive: true,
      'priceChange.daily.trend': trendType
    };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    // Get latest entry for each crop
    const trending = await MarketPrice.aggregate([
      { $match: query },
      { $sort: { date: -1 } },
      {
        $group: {
          _id: '$cropName',
          latestEntry: { $first: '$$ROOT' },
          avgChange: { $avg: '$priceChange.daily.percentage' }
        }
      },
      { $sort: { avgChange: trendType === 'up' ? -1 : 1 } },
      { $limit: parseInt(limit) },
      {
        $project: {
          cropName: '$_id',
          price: '$latestEntry.price',
          priceChange: '$latestEntry.priceChange',
          mandi: '$latestEntry.mandi',
          date: '$latestEntry.date',
          averageChange: { $round: ['$avgChange', 2] }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      count: trending.length,
      data: trending
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching trending crops',
      error: error.message
    });
  }
};

/**
 * @desc    Get mandis by state
 * @route   GET /api/market-prices/mandis
 * @access  Public
 */
exports.getMandis = async (req, res) => {
  try {
    const { state, district, cropName } = req.query;

    const query = { isActive: true };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    if (district) {
      query['mandi.location.district'] = new RegExp(district, 'i');
    }

    if (cropName) {
      query.cropName = new RegExp(cropName, 'i');
    }

    const mandis = await MarketPrice.aggregate([
      { $match: query },
      {
        $group: {
          _id: {
            name: '$mandi.name',
            state: '$mandi.location.state',
            district: '$mandi.location.district',
            city: '$mandi.location.city',
            mandiCode: '$mandi.mandiCode'
          }
        }
      },
      {
        $project: {
          _id: 0,
          name: '$_id.name',
          state: '$_id.state',
          district: '$_id.district',
          city: '$_id.city',
          mandiCode: '$_id.mandiCode'
        }
      },
      { $sort: { state: 1, name: 1 } }
    ]);

    res.status(200).json({
      success: true,
      count: mandis.length,
      data: mandis
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching mandis',
      error: error.message
    });
  }
};

/**
 * @desc    Get available crops
 * @route   GET /api/market-prices/crops
 * @access  Public
 */
exports.getAvailableCrops = async (req, res) => {
  try {
    const { state, mandi } = req.query;

    const query = { isActive: true };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    if (mandi) {
      query['mandi.name'] = new RegExp(mandi, 'i');
    }

    const crops = await MarketPrice.distinct('cropName', query);

    res.status(200).json({
      success: true,
      count: crops.length,
      data: crops.sort()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching available crops',
      error: error.message
    });
  }
};

/**
 * @desc    Verify market price entry
 * @route   PUT /api/market-prices/:id/verify
 * @access  Private (Admin)
 */
exports.verifyMarketPrice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid market price ID'
      });
    }

    const marketPrice = await MarketPrice.findById(id);

    if (!marketPrice) {
      return res.status(404).json({
        success: false,
        message: 'Market price not found'
      });
    }

    marketPrice.isVerified = !marketPrice.isVerified;
    marketPrice.verifiedBy = marketPrice.isVerified ? req.user._id : undefined;
    await marketPrice.save();

    res.status(200).json({
      success: true,
      message: `Market price ${marketPrice.isVerified ? 'verified' : 'unverified'} successfully`,
      data: {
        isVerified: marketPrice.isVerified
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error verifying market price',
      error: error.message
    });
  }
};

/**
 * @desc    Get price statistics
 * @route   GET /api/market-prices/statistics
 * @access  Public
 */
exports.getPriceStatistics = async (req, res) => {
  try {
    const { state } = req.query;

    const query = { isActive: true };

    if (state) {
      query['mandi.location.state'] = new RegExp(state, 'i');
    }

    const stats = await MarketPrice.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalEntries: { $sum: 1 },
          totalCrops: { $addToSet: '$cropName' },
          totalMandis: { $addToSet: '$mandi.name' },
          pricesUp: {
            $sum: {
              $cond: [{ $eq: ['$priceChange.daily.trend', 'up'] }, 1, 0]
            }
          },
          pricesDown: {
            $sum: {
              $cond: [{ $eq: ['$priceChange.daily.trend', 'down'] }, 1, 0]
            }
          },
          pricesStable: {
            $sum: {
              $cond: [{ $eq: ['$priceChange.daily.trend', 'stable'] }, 1, 0]
            }
          }
        }
      }
    ]);

    const statistics = stats.length > 0 ? {
      totalEntries: stats[0].totalEntries,
      totalCrops: stats[0].totalCrops.length,
      totalMandis: stats[0].totalMandis.length,
      trends: {
        up: stats[0].pricesUp,
        down: stats[0].pricesDown,
        stable: stats[0].pricesStable
      }
    } : {
      totalEntries: 0,
      totalCrops: 0,
      totalMandis: 0,
      trends: { up: 0, down: 0, stable: 0 }
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching price statistics',
      error: error.message
    });
  }
};

module.exports = exports;
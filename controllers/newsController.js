const News = require('../models/News');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * @desc    Create news
 * @route   POST /api/news
 * @access  Private (Admin)
 */
exports.createNews = async (req, res) => {
  try {
    const {
      title,
      content,
      summary,
      newsType,
      category,
      media,
      featuredImage,
      relatedCrops,
      affectedRegions,
      priceUpdate,
      diseaseAlert,
      weatherInfo,
      source,
      priority,
      isPublished,
      publishedAt,
      expiresAt,
      tags,
      language,
      translations,
      seoMeta
    } = req.body;

    // Validate required fields
    if (!title || !content || !newsType || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, content, news type, and category'
      });
    }

    // Create news
    const news = await News.create({
      title,
      content,
      summary,
      newsType,
      category,
      media: media || [],
      featuredImage,
      relatedCrops: relatedCrops || [],
      affectedRegions: affectedRegions || [],
      priceUpdate,
      diseaseAlert,
      weatherInfo,
      source,
      priority: priority || 'medium',
      isPublished: isPublished || false,
      publishedAt: isPublished ? (publishedAt || Date.now()) : undefined,
      expiresAt,
      tags: tags || [],
      language: language || 'en',
      translations: translations || [],
      seoMeta,
      createdBy: req.user._id // Assuming admin user
    });

    res.status(201).json({
      success: true,
      message: 'News created successfully',
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating news',
      error: error.message
    });
  }
};

/**
 * @desc    Get all news with filtering
 * @route   GET /api/news
 * @access  Public
 */
exports.getNews = async (req, res) => {
  try {
    const {
      newsType,
      category,
      crop,
      state,
      district,
      priority,
      language,
      tags,
      isPublished = 'true',
      sortBy = 'recent',
      page = 1,
      limit = 20
    } = req.query;

    // Build query
    const query = {};

    // Only show published news for public access
    if (isPublished === 'true') {
      query.isPublished = true;
      query.publishedAt = { $lte: new Date() };
      query.$or = [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ];
    }

    if (newsType) {
      query.newsType = newsType;
    }

    if (category) {
      query.category = category;
    }

    if (crop) {
      query.relatedCrops = { $in: [crop] };
    }

    if (state) {
      query['affectedRegions.state'] = new RegExp(state, 'i');
    }

    if (district) {
      query['affectedRegions.districts'] = new RegExp(district, 'i');
    }

    if (priority) {
      query.priority = priority;
    }

    if (language) {
      query.language = language;
    }

    if (tags) {
      const tagsArray = tags.split(',').map(tag => tag.trim());
      query.tags = { $in: tagsArray };
    }

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'popular':
        sortOption = { views: -1, 'likes.length': -1 };
        break;
      case 'priority':
        sortOption = { priority: -1, publishedAt: -1 };
        break;
      case 'recent':
      default:
        sortOption = { publishedAt: -1, createdAt: -1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const news = await News.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments(query);

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching news',
      error: error.message
    });
  }
};

/**
 * @desc    Get single news by ID
 * @route   GET /api/news/:id
 * @access  Public
 */
exports.getNewsById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id)
      .populate('comments.user', 'name profileImage')
      .populate('createdBy', 'name');

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // Increment view count and track viewer (if user is logged in)
    if (req.user && !news.viewedBy.some(v => v.user.toString() === req.user._id.toString())) {
      news.views += 1;
      news.viewedBy.push({
        user: req.user._id,
        viewedAt: Date.now()
      });
      await news.save();
    } else if (!req.user) {
      news.views += 1;
      await news.save();
    }

    res.status(200).json({
      success: true,
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching news',
      error: error.message
    });
  }
};

/**
 * @desc    Update news
 * @route   PUT /api/news/:id
 * @access  Private (Admin)
 */
exports.updateNews = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    let news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // If publishing for the first time, set publishedAt
    if (req.body.isPublished && !news.isPublished) {
      req.body.publishedAt = Date.now();
    }

    news = await News.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'News updated successfully',
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating news',
      error: error.message
    });
  }
};

/**
 * @desc    Delete news
 * @route   DELETE /api/news/:id
 * @access  Private (Admin)
 */
exports.deleteNews = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    await news.deleteOne();

    res.status(200).json({
      success: true,
      message: 'News deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting news',
      error: error.message
    });
  }
};

/**
 * @desc    Toggle like on news
 * @route   POST /api/news/:id/like
 * @access  Private
 */
exports.toggleLike = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // Toggle like
    const likeIndex = news.likes.indexOf(req.user._id);
    let liked = false;

    if (likeIndex > -1) {
      news.likes.splice(likeIndex, 1);
    } else {
      news.likes.push(req.user._id);
      liked = true;
    }

    await news.save();

    res.status(200).json({
      success: true,
      message: liked ? 'News liked' : 'News unliked',
      data: {
        liked,
        likesCount: news.likesCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error toggling like',
      error: error.message
    });
  }
};

/**
 * @desc    Toggle bookmark on news
 * @route   POST /api/news/:id/bookmark
 * @access  Private
 */
exports.toggleBookmark = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // Toggle bookmark
    const bookmarkIndex = news.bookmarkedBy.indexOf(req.user._id);
    let bookmarked = false;

    if (bookmarkIndex > -1) {
      news.bookmarkedBy.splice(bookmarkIndex, 1);
    } else {
      news.bookmarkedBy.push(req.user._id);
      bookmarked = true;
    }

    await news.save();

    res.status(200).json({
      success: true,
      message: bookmarked ? 'News bookmarked' : 'Bookmark removed',
      data: {
        bookmarked,
        bookmarksCount: news.bookmarksCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error toggling bookmark',
      error: error.message
    });
  }
};

/**
 * @desc    Add comment to news
 * @route   POST /api/news/:id/comments
 * @access  Private
 */
exports.addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    if (!text || text.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // Add comment
    news.comments.push({
      user: req.user._id,
      text: text.trim(),
      createdAt: Date.now()
    });

    await news.save();

    // Populate the newly added comment
    await news.populate('comments.user', 'name profileImage');

    const newComment = news.comments[news.comments.length - 1];

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: newComment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding comment',
      error: error.message
    });
  }
};

/**
 * @desc    Delete comment
 * @route   DELETE /api/news/:id/comments/:commentId
 * @access  Private
 */
exports.deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news or comment ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    // Find comment
    const comment = news.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    // Check if user is comment owner or admin
    if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this comment'
      });
    }

    // Remove comment
    news.comments.pull(commentId);
    await news.save();

    res.status(200).json({
      success: true,
      message: 'Comment deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting comment',
      error: error.message
    });
  }
};

/**
 * @desc    Increment share count
 * @route   POST /api/news/:id/share
 * @access  Private
 */
exports.incrementShareCount = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findByIdAndUpdate(
      id,
      { $inc: { shares: 1 } },
      { new: true }
    );

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Share count incremented',
      data: {
        shares: news.shares
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error incrementing share count',
      error: error.message
    });
  }
};

/**
 * @desc    Get trending news
 * @route   GET /api/news/trending
 * @access  Public
 */
exports.getTrendingNews = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Get news from last 7 days with high engagement
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const news = await News.find({
      isPublished: true,
      publishedAt: { $gte: sevenDaysAgo, $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    })
      .sort({ views: -1, 'likes.length': -1, shares: -1 })
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    res.status(200).json({
      success: true,
      count: news.length,
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching trending news',
      error: error.message
    });
  }
};

/**
 * @desc    Get urgent/priority news
 * @route   GET /api/news/urgent
 * @access  Public
 */
exports.getUrgentNews = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const news = await News.find({
      isPublished: true,
      priority: 'urgent',
      publishedAt: { $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    })
      .sort({ publishedAt: -1 })
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    res.status(200).json({
      success: true,
      count: news.length,
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching urgent news',
      error: error.message
    });
  }
};

/**
 * @desc    Get price updates
 * @route   GET /api/news/price-updates
 * @access  Public
 */
exports.getPriceUpdates = async (req, res) => {
  try {
    const { crop, mandi, page = 1, limit = 20 } = req.query;

    const query = {
      isPublished: true,
      newsType: 'price-update',
      publishedAt: { $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    };

    if (crop) {
      query['priceUpdate.crop'] = new RegExp(crop, 'i');
    }

    if (mandi) {
      query['priceUpdate.mandi'] = new RegExp(mandi, 'i');
    }

    const skip = (page - 1) * limit;

    const news = await News.find(query)
      .sort({ 'priceUpdate.updateDate': -1, publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments(query);

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching price updates',
      error: error.message
    });
  }
};

/**
 * @desc    Get disease alerts
 * @route   GET /api/news/disease-alerts
 * @access  Public
 */
exports.getDiseaseAlerts = async (req, res) => {
  try {
    const { crop, severity, state, page = 1, limit = 20 } = req.query;

    const query = {
      isPublished: true,
      newsType: 'disease-alert',
      publishedAt: { $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    };

    if (crop) {
      query['diseaseAlert.affectedCrops'] = new RegExp(crop, 'i');
    }

    if (severity) {
      query['diseaseAlert.severity'] = severity;
    }

    if (state) {
      query['diseaseAlert.affectedAreas'] = new RegExp(state, 'i');
    }

    const skip = (page - 1) * limit;

    const news = await News.find(query)
      .sort({ 'diseaseAlert.severity': -1, publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments(query);

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching disease alerts',
      error: error.message
    });
  }
};

/**
 * @desc    Get weather alerts
 * @route   GET /api/news/weather-alerts
 * @access  Public
 */
exports.getWeatherAlerts = async (req, res) => {
  try {
    const { weatherType, state, page = 1, limit = 20 } = req.query;

    const query = {
      isPublished: true,
      newsType: 'weather-alert',
      publishedAt: { $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    };

    if (weatherType) {
      query['weatherInfo.weatherType'] = weatherType;
    }

    if (state) {
      query['affectedRegions.state'] = new RegExp(state, 'i');
    }

    const skip = (page - 1) * limit;

    const news = await News.find(query)
      .sort({ 'weatherInfo.expectedDate': 1, publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments(query);

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching weather alerts',
      error: error.message
    });
  }
};

/**
 * @desc    Get personalized news for user
 * @route   GET /api/news/personalized
 * @access  Private
 */
exports.getPersonalizedNews = async (req, res) => {
  try {
    const { limit = 20 } = req.query;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Build personalized query based on user's farm details
    const query = {
      isPublished: true,
      publishedAt: { $lte: new Date() },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    };

    const orConditions = [];

    // Match primary crops
    if (user.farmDetails?.primaryCrops && user.farmDetails.primaryCrops.length > 0) {
      orConditions.push({
        relatedCrops: { $in: user.farmDetails.primaryCrops }
      });
    }

    // Match location
    if (user.farmDetails?.location?.state) {
      orConditions.push({
        'affectedRegions.state': user.farmDetails.location.state
      });
    }

    // Match language
    if (user.preferences?.language) {
      orConditions.push({
        language: user.preferences.language
      });
    }

    if (orConditions.length > 0) {
      query.$and = [{ $or: orConditions }];
    }

    const news = await News.find(query)
      .sort({ priority: -1, publishedAt: -1 })
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    res.status(200).json({
      success: true,
      count: news.length,
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching personalized news',
      error: error.message
    });
  }
};

/**
 * @desc    Get bookmarked news
 * @route   GET /api/news/bookmarked
 * @access  Private
 */
exports.getBookmarkedNews = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const skip = (page - 1) * limit;

    const news = await News.find({
      bookmarkedBy: req.user._id
    })
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments({ bookmarkedBy: req.user._id });

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching bookmarked news',
      error: error.message
    });
  }
};

/**
 * @desc    Search news
 * @route   GET /api/news/search
 * @access  Public
 */
exports.searchNews = async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;

    if (!q || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const query = {
      isPublished: true,
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { content: { $regex: q, $options: 'i' } },
        { summary: { $regex: q, $options: 'i' } },
        { tags: { $regex: q, $options: 'i' } }
      ]
    };

    const skip = (page - 1) * limit;

    const news = await News.find(query)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-viewedBy -comments -createdBy')
      .lean();

    const total = await News.countDocuments(query);

    res.status(200).json({
      success: true,
      count: news.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: news
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching news',
      error: error.message
    });
  }
};

/**
 * @desc    Publish/Unpublish news
 * @route   PUT /api/news/:id/publish
 * @access  Private (Admin)
 */
exports.togglePublish = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    news.isPublished = !news.isPublished;
    
    if (news.isPublished && !news.publishedAt) {
      news.publishedAt = Date.now();
    }

    await news.save();

    res.status(200).json({
      success: true,
      message: `News ${news.isPublished ? 'published' : 'unpublished'} successfully`,
      data: {
        isPublished: news.isPublished,
        publishedAt: news.publishedAt
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error toggling publish status',
      error: error.message
    });
  }
};

/**
 * @desc    Get news statistics
 * @route   GET /api/news/:id/statistics
 * @access  Private (Admin)
 */
exports.getNewsStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid news ID'
      });
    }

    const news = await News.findById(id);

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'News not found'
      });
    }

    const statistics = {
      views: news.views,
      likes: news.likesCount,
      bookmarks: news.bookmarksCount,
      shares: news.shares,
      comments: news.comments.length,
      publishedAt: news.publishedAt,
      engagement: {
        engagementRate: news.views > 0 
          ? (((news.likesCount + news.bookmarksCount + news.shares) / news.views) * 100).toFixed(2)
          : 0
      }
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching news statistics',
      error: error.message
    });
  }
};

module.exports = exports;
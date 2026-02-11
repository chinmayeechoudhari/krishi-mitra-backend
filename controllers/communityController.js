const CommunityPost = require('../models/CommunityPost');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * @desc    Create new community post
 * @route   POST /api/community/posts
 * @access  Private
 */
exports.createPost = async (req, res) => {
  try {
    const {
      postType,
      question,
      parentQuestion,
      content,
      filterCriteria,
      language
    } = req.body;

    // Validate required fields
    if (!postType || !content || !content.text) {
      return res.status(400).json({
        success: false,
        message: 'Post type and content text are required'
      });
    }

    // Validate question type posts
    if (postType === 'question' && (!question || !question.title)) {
      return res.status(400).json({
        success: false,
        message: 'Question title is required for question posts'
      });
    }

    // Validate answer type posts
    if (postType === 'answer' && !parentQuestion) {
      return res.status(400).json({
        success: false,
        message: 'Parent question is required for answer posts'
      });
    }

    // If answer type, verify parent question exists
    if (postType === 'answer') {
      const parentPost = await CommunityPost.findById(parentQuestion);
      if (!parentPost || parentPost.postType !== 'question') {
        return res.status(404).json({
          success: false,
          message: 'Valid parent question not found'
        });
      }
    }

    // Create post
    const post = await CommunityPost.create({
      author: req.user._id,
      postType,
      question: postType === 'question' ? question : undefined,
      parentQuestion: postType === 'answer' ? parentQuestion : undefined,
      content,
      filterCriteria: filterCriteria || {},
      language: language || req.user.preferences?.language || 'en'
    });

    // If this is an answer, increment answers count on parent question
    if (postType === 'answer') {
      await CommunityPost.findByIdAndUpdate(parentQuestion, {
        $inc: { answersCount: 1 }
      });
    }

    // Populate author details
    await post.populate('author', 'name profileImage farmDetails.location.state');

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: post
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating post',
      error: error.message
    });
  }
};

/**
 * @desc    Get all community posts with filtering
 * @route   GET /api/community/posts
 * @access  Public
 */
exports.getPosts = async (req, res) => {
  try {
    const {
      postType,
      cropType,
      soilType,
      state,
      district,
      language,
      isResolved,
      sortBy = 'recent',
      page = 1,
      limit = 20
    } = req.query;

    // Build query
    const query = { isActive: true };

    if (postType) {
      query.postType = postType;
    }

    if (cropType) {
      query['filterCriteria.cropType'] = new RegExp(cropType, 'i');
    }

    if (soilType) {
      query['filterCriteria.soilType'] = soilType;
    }

    if (state) {
      query['filterCriteria.region.state'] = new RegExp(state, 'i');
    }

    if (district) {
      query['filterCriteria.region.district'] = new RegExp(district, 'i');
    }

    if (language) {
      query.language = language;
    }

    if (isResolved !== undefined) {
      query['question.isResolved'] = isResolved === 'true';
    }

    // Only get questions (not answers) for main feed
    if (!postType) {
      query.postType = { $ne: 'answer' };
    }

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'popular':
        sortOption = { likesCount: -1, views: -1 };
        break;
      case 'trending':
        sortOption = { helpfulCount: -1, views: -1 };
        break;
      case 'unanswered':
        query.postType = 'question';
        query.answersCount = 0;
        sortOption = { createdAt: -1 };
        break;
      case 'recent':
      default:
        sortOption = { isPinned: -1, createdAt: -1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const posts = await CommunityPost.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('author', 'name profileImage farmDetails.location.state isVerified')
      .populate('question.acceptedAnswer', 'content author')
      .select('-reports -viewedBy -markedHelpfulBy');

    const total = await CommunityPost.countDocuments(query);

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching posts',
      error: error.message
    });
  }
};

/**
 * @desc    Get single post by ID
 * @route   GET /api/community/posts/:id
 * @access  Public
 */
exports.getPostById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    const post = await CommunityPost.findById(id)
      .populate('author', 'name profileImage farmDetails.location isPremium isVerified')
      .populate('comments.user', 'name profileImage')
      .populate('question.acceptedAnswer')
      .populate('likes.user', 'name profileImage');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Increment view count and track viewer (if user is logged in)
    if (req.user && !post.viewedBy.includes(req.user._id)) {
      post.views += 1;
      post.viewedBy.push(req.user._id);
      await post.save();
    } else if (!req.user) {
      post.views += 1;
      await post.save();
    }

    res.status(200).json({
      success: true,
      data: post
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching post',
      error: error.message
    });
  }
};

/**
 * @desc    Get answers for a question
 * @route   GET /api/community/posts/:id/answers
 * @access  Public
 */
exports.getAnswers = async (req, res) => {
  try {
    const { id } = req.params;
    const { sortBy = 'recent', page = 1, limit = 10 } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    // Verify the parent is a question
    const question = await CommunityPost.findById(id);
    if (!question || question.postType !== 'question') {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Build query for answers
    const query = {
      parentQuestion: id,
      postType: 'answer',
      isActive: true
    };

    // Sorting
    let sortOption = {};
    switch (sortBy) {
      case 'helpful':
        sortOption = { helpfulCount: -1, createdAt: -1 };
        break;
      case 'popular':
        sortOption = { 'likes.length': -1, createdAt: -1 };
        break;
      case 'recent':
      default:
        sortOption = { createdAt: -1 };
    }

    // Pagination
    const skip = (page - 1) * limit;

    const answers = await CommunityPost.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('author', 'name profileImage farmDetails.location isPremium isVerified')
      .populate('comments.user', 'name profileImage');

    const total = await CommunityPost.countDocuments(query);

    res.status(200).json({
      success: true,
      count: answers.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: answers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching answers',
      error: error.message
    });
  }
};

/**
 * @desc    Update post
 * @route   PUT /api/community/posts/:id
 * @access  Private
 */
exports.updatePost = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    let post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check ownership
    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this post'
      });
    }

    // Update post
    const updateFields = {};
    if (req.body.content) updateFields.content = req.body.content;
    if (req.body.question) updateFields.question = req.body.question;
    if (req.body.filterCriteria) updateFields.filterCriteria = req.body.filterCriteria;

    post = await CommunityPost.findByIdAndUpdate(id, updateFields, {
      new: true,
      runValidators: true
    }).populate('author', 'name profileImage');

    res.status(200).json({
      success: true,
      message: 'Post updated successfully',
      data: post
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating post',
      error: error.message
    });
  }
};

/**
 * @desc    Delete post
 * @route   DELETE /api/community/posts/:id
 * @access  Private
 */
exports.deletePost = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check ownership
    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this post'
      });
    }

    // If this is an answer, decrement parent question's answer count
    if (post.postType === 'answer' && post.parentQuestion) {
      await CommunityPost.findByIdAndUpdate(post.parentQuestion, {
        $inc: { answersCount: -1 }
      });
    }

    // Soft delete by setting isActive to false
    post.isActive = false;
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting post',
      error: error.message
    });
  }
};

/**
 * @desc    Toggle like on post
 * @route   POST /api/community/posts/:id/like
 * @access  Private
 */
exports.toggleLike = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Toggle like
    const liked = post.toggleLike(req.user._id);
    await post.save();

    res.status(200).json({
      success: true,
      message: liked ? 'Post liked' : 'Post unliked',
      data: {
        liked,
        likesCount: post.likesCount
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
 * @desc    Add comment to post
 * @route   POST /api/community/posts/:id/comments
 * @access  Private
 */
exports.addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    if (!text || text.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Add comment
    post.comments.push({
      user: req.user._id,
      text: text.trim(),
      createdAt: Date.now()
    });

    await post.save();

    // Populate the newly added comment
    await post.populate('comments.user', 'name profileImage');

    const newComment = post.comments[post.comments.length - 1];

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
 * @route   DELETE /api/community/posts/:id/comments/:commentId
 * @access  Private
 */
exports.deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post or comment ID'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Find comment
    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    // Check if user is comment owner or post owner
    if (
      comment.user.toString() !== req.user._id.toString() &&
      post.author.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this comment'
      });
    }

    // Remove comment
    post.comments.pull(commentId);
    await post.save();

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
 * @desc    Toggle like on comment
 * @route   POST /api/community/posts/:id/comments/:commentId/like
 * @access  Private
 */
exports.toggleCommentLike = async (req, res) => {
  try {
    const { id, commentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post or comment ID'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Find comment
    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    // Toggle like
    const likeIndex = comment.likes.indexOf(req.user._id);
    let liked = false;

    if (likeIndex > -1) {
      comment.likes.splice(likeIndex, 1);
    } else {
      comment.likes.push(req.user._id);
      liked = true;
    }

    await post.save();

    res.status(200).json({
      success: true,
      message: liked ? 'Comment liked' : 'Comment unliked',
      data: {
        liked,
        likesCount: comment.likes.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error toggling comment like',
      error: error.message
    });
  }
};

/**
 * @desc    Mark post as helpful
 * @route   POST /api/community/posts/:id/helpful
 * @access  Private
 */
exports.markHelpful = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check if already marked helpful
    const alreadyMarked = post.markedHelpfulBy.includes(req.user._id);

    if (alreadyMarked) {
      // Remove from helpful
      post.markedHelpfulBy.pull(req.user._id);
      post.helpfulCount = Math.max(0, post.helpfulCount - 1);
    } else {
      // Add to helpful
      post.markedHelpfulBy.push(req.user._id);
      post.helpfulCount += 1;
    }

    await post.save();

    res.status(200).json({
      success: true,
      message: alreadyMarked ? 'Removed from helpful' : 'Marked as helpful',
      data: {
        helpful: !alreadyMarked,
        helpfulCount: post.helpfulCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error marking post as helpful',
      error: error.message
    });
  }
};

/**
 * @desc    Accept answer for question
 * @route   POST /api/community/posts/:questionId/accept/:answerId
 * @access  Private
 */
exports.acceptAnswer = async (req, res) => {
  try {
    const { questionId, answerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(questionId) || !mongoose.Types.ObjectId.isValid(answerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid question or answer ID'
      });
    }

    const question = await CommunityPost.findById(questionId);

    if (!question || question.postType !== 'question') {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is the question author
    if (question.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only question author can accept answers'
      });
    }

    // Verify answer exists and is for this question
    const answer = await CommunityPost.findById(answerId);

    if (!answer || answer.postType !== 'answer' || answer.parentQuestion.toString() !== questionId) {
      return res.status(404).json({
        success: false,
        message: 'Valid answer not found for this question'
      });
    }

    // Accept answer
    question.question.acceptedAnswer = answerId;
    question.question.isResolved = true;
    await question.save();

    res.status(200).json({
      success: true,
      message: 'Answer accepted successfully',
      data: question
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error accepting answer',
      error: error.message
    });
  }
};

/**
 * @desc    Report post
 * @route   POST /api/community/posts/:id/report
 * @access  Private
 */
exports.reportPost = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    if (!reason || reason.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Report reason is required'
      });
    }

    const post = await CommunityPost.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check if already reported by this user
    const alreadyReported = post.reports.some(
      report => report.reportedBy.toString() === req.user._id.toString()
    );

    if (alreadyReported) {
      return res.status(400).json({
        success: false,
        message: 'You have already reported this post'
      });
    }

    // Add report
    post.reports.push({
      reportedBy: req.user._id,
      reason: reason.trim(),
      reportedAt: Date.now()
    });

    post.isReported = true;
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post reported successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error reporting post',
      error: error.message
    });
  }
};

/**
 * @desc    Get posts by user
 * @route   GET /api/community/users/:userId/posts
 * @access  Public
 */
exports.getUserPosts = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const query = {
      author: userId,
      isActive: true,
      postType: { $ne: 'answer' } // Don't include answers in user's main posts
    };

    const skip = (page - 1) * limit;

    const posts = await CommunityPost.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('author', 'name profileImage')
      .select('-reports -viewedBy -markedHelpfulBy');

    const total = await CommunityPost.countDocuments(query);

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user posts',
      error: error.message
    });
  }
};

/**
 * @desc    Search posts
 * @route   GET /api/community/posts/search
 * @access  Public
 */
exports.searchPosts = async (req, res) => {
  try {
    const { q, postType, page = 1, limit = 20 } = req.query;

    if (!q || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const query = {
      isActive: true,
      $or: [
        { 'content.text': { $regex: q, $options: 'i' } },
        { 'question.title': { $regex: q, $options: 'i' } },
        { 'question.description': { $regex: q, $options: 'i' } },
        { 'question.tags': { $regex: q, $options: 'i' } }
      ]
    };

    if (postType) {
      query.postType = postType;
    }

    const skip = (page - 1) * limit;

    const posts = await CommunityPost.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('author', 'name profileImage farmDetails.location.state')
      .select('-reports -viewedBy -markedHelpfulBy');

    const total = await CommunityPost.countDocuments(query);

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error searching posts',
      error: error.message
    });
  }
};

/**
 * @desc    Get trending posts
 * @route   GET /api/community/posts/trending
 * @access  Public
 */
exports.getTrendingPosts = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Get posts from last 7 days with high engagement
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const posts = await CommunityPost.find({
      isActive: true,
      postType: { $ne: 'answer' },
      createdAt: { $gte: sevenDaysAgo }
    })
      .sort({ views: -1, helpfulCount: -1, 'likes.length': -1 })
      .limit(parseInt(limit))
      .populate('author', 'name profileImage farmDetails.location.state isVerified')
      .select('-reports -viewedBy -markedHelpfulBy');

    res.status(200).json({
      success: true,
      count: posts.length,
      data: posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching trending posts',
      error: error.message
    });
  }
};

/**
 * @desc    Get recommended posts for user
 * @route   GET /api/community/posts/recommended
 * @access  Private
 */
exports.getRecommendedPosts = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Build recommendation query based on user's farm details
    const query = {
      isActive: true,
      postType: { $ne: 'answer' },
      author: { $ne: req.user._id } // Don't recommend user's own posts
    };

    const orConditions = [];

    // Match soil type
    if (user.farmDetails?.soilType) {
      orConditions.push({ 'filterCriteria.soilType': user.farmDetails.soilType });
    }

    // Match primary crops
    if (user.farmDetails?.primaryCrops && user.farmDetails.primaryCrops.length > 0) {
      orConditions.push({
        'filterCriteria.cropType': { $in: user.farmDetails.primaryCrops }
      });
    }

    // Match location
    if (user.farmDetails?.location?.state) {
      orConditions.push({
        'filterCriteria.region.state': user.farmDetails.location.state
      });
    }

    if (orConditions.length > 0) {
      query.$or = orConditions;
    }

    const posts = await CommunityPost.find(query)
      .sort({ createdAt: -1, views: -1 })
      .limit(parseInt(limit))
      .populate('author', 'name profileImage farmDetails.location.state isVerified')
      .select('-reports -viewedBy -markedHelpfulBy');

    res.status(200).json({
      success: true,
      count: posts.length,
      data: posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching recommended posts',
      error: error.message
    });
  }
};

module.exports = exports;
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const mongoose = require('mongoose');

/**
 * Generate JWT Token
 */
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'your-secret-key', {
    expiresIn: process.env.JWT_EXPIRE || '30d'
  });
};

/**
 * @desc    Register new user
 * @route   POST /api/users/register
 * @access  Public
 */
exports.register = async (req, res) => {
  try {
    const {
      name,
      phoneNumber,
      email,
      password,
      farmDetails,
      animals,
      preferences
    } = req.body;

    // Validate required fields
    if (!name || !phoneNumber || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, phone number and password'
      });
    }

    // Check if user already exists
    const userExists = await User.findOne({ phoneNumber });

    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this phone number'
      });
    }

    // Validate farmDetails if provided
    if (farmDetails && (!farmDetails.landSize || !farmDetails.soilType)) {
      return res.status(400).json({
        success: false,
        message: 'Land size and soil type are required in farm details'
      });
    }

    // Create user
    const user = await User.create({
      name,
      phoneNumber,
      email,
      password,
      farmDetails,
      animals: animals || [],
      preferences: preferences || {}
    });

    // Generate OTP for verification
    const otp = user.generateOTP();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    // Remove password from response
    user.password = undefined;
    user.verificationOTP = undefined;
    user.verificationOTPExpires = undefined;

    res.status(201).json({
      success: true,
      message: 'User registered successfully. OTP sent for verification.',
      data: {
        user,
        token,
        otp // In production, send via SMS instead of returning in response
      }
    });
  } catch (error) {
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Phone number already registered'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error registering user',
      error: error.message
    });
  }
};

/**
 * @desc    Login user
 * @route   POST /api/users/login
 * @access  Public
 */
exports.login = async (req, res) => {
  try {
    const { phoneNumber, password } = req.body;

    // Validate input
    if (!phoneNumber || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide phone number and password'
      });
    }

    // Find user and include password field
    const user = await User.findOne({ phoneNumber }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account has been deactivated. Please contact support.'
      });
    }

    // Verify password
    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login
    user.lastLogin = Date.now();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    // Remove password from response
    user.password = undefined;

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error logging in',
      error: error.message
    });
  }
};

/**
 * @desc    Verify OTP
 * @route   POST /api/users/verify-otp
 * @access  Private
 */
exports.verifyOTP = async (req, res) => {
  try {
    const { otp } = req.body;

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: 'Please provide OTP'
      });
    }

    // Find user with OTP
    const user = await User.findById(req.user._id)
      .select('+verificationOTP +verificationOTPExpires');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if OTP is correct and not expired
    if (user.verificationOTP !== otp) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP'
      });
    }

    if (user.verificationOTPExpires < Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'OTP has expired'
      });
    }

    // Mark user as verified
    user.isVerified = true;
    user.verificationOTP = undefined;
    user.verificationOTPExpires = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Phone number verified successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error verifying OTP',
      error: error.message
    });
  }
};

/**
 * @desc    Resend OTP
 * @route   POST /api/users/resend-otp
 * @access  Private
 */
exports.resendOTP = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'User is already verified'
      });
    }

    // Generate new OTP
    const otp = user.generateOTP();
    await user.save();

    res.status(200).json({
      success: true,
      message: 'OTP sent successfully',
      otp // In production, send via SMS instead of returning in response
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error resending OTP',
      error: error.message
    });
  }
};

/**
 * @desc    Get current user profile
 * @route   GET /api/users/profile
 * @access  Private
 */
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching profile',
      error: error.message
    });
  }
};

/**
 * @desc    Update user profile
 * @route   PUT /api/users/profile
 * @access  Private
 */
exports.updateProfile = async (req, res) => {
  try {
    const {
      name,
      email,
      farmDetails,
      animals,
      preferences,
      profileImage
    } = req.body;

    // Fields that can be updated
    const updateFields = {};
    if (name) updateFields.name = name;
    if (email) updateFields.email = email;
    if (farmDetails) updateFields.farmDetails = farmDetails;
    if (animals) updateFields.animals = animals;
    if (preferences) updateFields.preferences = preferences;
    if (profileImage) updateFields.profileImage = profileImage;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateFields,
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating profile',
      error: error.message
    });
  }
};

/**
 * @desc    Change password
 * @route   PUT /api/users/change-password
 * @access  Private
 */
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current password and new password'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long'
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isPasswordCorrect = await user.comparePassword(currentPassword);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error changing password',
      error: error.message
    });
  }
};

/**
 * @desc    Forgot password - Send reset token
 * @route   POST /api/users/forgot-password
 * @access  Public
 */
exports.forgotPassword = async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Please provide phone number'
      });
    }

    const user = await User.findOne({ phoneNumber });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found with this phone number'
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Hash token and set to resetPasswordToken field
    user.resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Set expire time (10 minutes)
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000;

    await user.save();

    // In production, send resetToken via SMS
    res.status(200).json({
      success: true,
      message: 'Password reset token sent',
      resetToken // In production, send via SMS instead of returning in response
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error processing forgot password request',
      error: error.message
    });
  }
};

/**
 * @desc    Reset password
 * @route   POST /api/users/reset-password
 * @access  Public
 */
exports.resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (!resetToken || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide reset token and new password'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    // Hash the token from request
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Find user with valid reset token
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token'
      });
    }

    // Set new password
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Generate new JWT token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
      data: {
        token
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error resetting password',
      error: error.message
    });
  }
};

/**
 * @desc    Update farm details
 * @route   PUT /api/users/farm-details
 * @access  Private
 */
exports.updateFarmDetails = async (req, res) => {
  try {
    const farmDetails = req.body;

    if (!farmDetails) {
      return res.status(400).json({
        success: false,
        message: 'Please provide farm details'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { farmDetails },
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Farm details updated successfully',
      data: user.farmDetails
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating farm details',
      error: error.message
    });
  }
};

/**
 * @desc    Add or update animals
 * @route   POST /api/users/animals
 * @access  Private
 */
exports.addAnimal = async (req, res) => {
  try {
    const { animalName, numberOfAnimals, averageAge } = req.body;

    if (!animalName || !numberOfAnimals) {
      return res.status(400).json({
        success: false,
        message: 'Please provide animal name and number of animals'
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Add animal
    user.animals.push({
      animalName,
      numberOfAnimals,
      averageAge
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: 'Animal added successfully',
      data: user.animals
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding animal',
      error: error.message
    });
  }
};

/**
 * @desc    Remove animal
 * @route   DELETE /api/users/animals/:animalId
 * @access  Private
 */
exports.removeAnimal = async (req, res) => {
  try {
    const { animalId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(animalId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid animal ID'
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Remove animal
    user.animals = user.animals.filter(
      animal => animal._id.toString() !== animalId
    );

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Animal removed successfully',
      data: user.animals
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error removing animal',
      error: error.message
    });
  }
};

/**
 * @desc    Update preferences
 * @route   PUT /api/users/preferences
 * @access  Private
 */
exports.updatePreferences = async (req, res) => {
  try {
    const preferences = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { preferences },
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Preferences updated successfully',
      data: user.preferences
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating preferences',
      error: error.message
    });
  }
};

/**
 * @desc    Activate premium
 * @route   POST /api/users/activate-premium
 * @access  Private
 */
exports.activatePremium = async (req, res) => {
  try {
    const { durationInDays } = req.body;

    if (!durationInDays || durationInDays < 1) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid duration in days'
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Calculate expiry date
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + durationInDays);

    user.isPremium = true;
    user.premiumExpiresAt = expiryDate;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Premium activated successfully',
      data: {
        isPremium: user.isPremium,
        premiumExpiresAt: user.premiumExpiresAt
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error activating premium',
      error: error.message
    });
  }
};

/**
 * @desc    Check premium status
 * @route   GET /api/users/premium-status
 * @access  Private
 */
exports.checkPremiumStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if premium has expired
    let isPremiumActive = user.isPremium;
    if (user.isPremium && user.premiumExpiresAt && user.premiumExpiresAt < Date.now()) {
      user.isPremium = false;
      isPremiumActive = false;
      await user.save();
    }

    res.status(200).json({
      success: true,
      data: {
        isPremium: isPremiumActive,
        premiumExpiresAt: user.premiumExpiresAt,
        daysRemaining: user.premiumExpiresAt 
          ? Math.ceil((user.premiumExpiresAt - Date.now()) / (1000 * 60 * 60 * 24))
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking premium status',
      error: error.message
    });
  }
};

/**
 * @desc    Deactivate account
 * @route   PUT /api/users/deactivate
 * @access  Private
 */
exports.deactivateAccount = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Account deactivated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deactivating account',
      error: error.message
    });
  }
};

/**
 * @desc    Delete account permanently
 * @route   DELETE /api/users/account
 * @access  Private
 */
exports.deleteAccount = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide password to confirm deletion'
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify password
    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password'
      });
    }

    await user.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting account',
      error: error.message
    });
  }
};

/**
 * @desc    Get user statistics
 * @route   GET /api/users/statistics
 * @access  Private
 */
exports.getUserStatistics = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get related statistics from other collections (example)
    const Crop = require('../models/Crop');
    
    const totalCrops = await Crop.countDocuments({ farmer: user._id });
    const activeCrops = await Crop.countDocuments({ 
      farmer: user._id, 
      isActive: true 
    });
    const completedCrops = await Crop.countDocuments({ 
      farmer: user._id, 
      completionStatus: 'completed' 
    });

    const statistics = {
      profile: {
        name: user.name,
        phoneNumber: user.phoneNumber,
        isVerified: user.isVerified,
        isPremium: user.isPremium,
        memberSince: user.createdAt
      },
      farm: {
        landSize: user.farmDetails?.landSize,
        soilType: user.farmDetails?.soilType,
        totalAnimals: user.animals.reduce((sum, animal) => sum + animal.numberOfAnimals, 0),
        animalTypes: user.animals.length
      },
      crops: {
        total: totalCrops,
        active: activeCrops,
        completed: completedCrops
      },
      financial: {
        totalProfit: user.totalProfit
      }
    };

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user statistics',
      error: error.message
    });
  }
};

module.exports = exports;
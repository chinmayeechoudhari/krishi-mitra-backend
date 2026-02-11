const mongoose = require('mongoose');

const workerSchema = new mongoose.Schema({
  // Farmer Reference
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Worker Details
  name: {
    type: String,
    required: true,
    trim: true
  },

  phoneNumber: {
    type: String,
    match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit phone number']
  },

  photo: {
    type: String
  },

  // Personal Information
  dateOfBirth: {
    type: Date
  },

  gender: {
    type: String,
    enum: ['male', 'female', 'other']
  },

  address: {
    street: String,
    village: String,
    district: String,
    state: String,
    pincode: String
  },

  // Employment Details
  employmentType: {
    type: String,
    enum: ['permanent', 'temporary', 'seasonal', 'daily-wage'],
    default: 'temporary'
  },

  joinedDate: {
    type: Date,
    default: Date.now
  },

  // Skills
  skills: [{
    type: String,
    enum: ['plowing', 'sowing', 'irrigation', 'harvesting', 'pesticide-application', 'machinery-operation', 'animal-care', 'general-labor']
  }],

  experience: {
    years: Number,
    description: String
  },

  // Wage Information
  wage: {
    amount: {
      type: Number,
      required: true
    },
    type: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'per-task'],
      default: 'daily'
    },
    currency: {
      type: String,
      default: 'INR'
    }
  },

  // Attendance Records
  attendance: [{
    date: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'half-day', 'leave'],
      default: 'present'
    },
    checkIn: Date,
    checkOut: Date,
    hoursWorked: Number,
    wageEarned: Number,
    notes: String
  }],

  // Work Assignments
  assignments: [{
    crop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop'
    },
    task: String,
    assignedDate: Date,
    deadline: Date,
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed', 'cancelled'],
      default: 'pending'
    },
    completedDate: Date,
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    notes: String
  }],

  // Payment History
  payments: [{
    paymentDate: {
      type: Date,
      required: true
    },
    amount: {
      type: Number,
      required: true
    },
    period: {
      from: Date,
      to: Date
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank-transfer', 'upi', 'cheque']
    },
    transactionId: String,
    notes: String,
    receipt: String
  }],

  // Financial Summary
  financials: {
    totalEarned: {
      type: Number,
      default: 0
    },
    totalPaid: {
      type: Number,
      default: 0
    },
    pendingPayment: {
      type: Number,
      default: 0
    },
    advance: {
      type: Number,
      default: 0
    }
  },

  // Documents
  documents: [{
    documentType: {
      type: String,
      enum: ['id-proof', 'address-proof', 'photo', 'bank-details', 'other']
    },
    documentName: String,
    documentUrl: String,
    uploadedDate: {
      type: Date,
      default: Date.now
    }
  }],

  // Performance Metrics
  performance: {
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    totalTasksCompleted: {
      type: Number,
      default: 0
    },
    attendancePercentage: {
      type: Number,
      default: 0
    }
  },

  // Emergency Contact
  emergencyContact: {
    name: String,
    relationship: String,
    phoneNumber: String
  },

  // Status
  isActive: {
    type: Boolean,
    default: true
  },

  leftDate: {
    type: Date
  },

  reasonForLeaving: {
    type: String
  },

  // Notes
  notes: {
    type: String
  }

}, {
  timestamps: true
});

// Method to calculate pending payment
workerSchema.methods.calculatePendingPayment = function() {
  const totalEarned = this.financials.totalEarned || 0;
  const totalPaid = this.financials.totalPaid || 0;
  const advance = this.financials.advance || 0;
  
  this.financials.pendingPayment = totalEarned - totalPaid - advance;
  return this.financials.pendingPayment;
};

// Method to calculate attendance percentage
workerSchema.methods.calculateAttendancePercentage = function() {
  if (this.attendance.length === 0) {
    return 0;
  }

  const presentDays = this.attendance.filter(att => 
    att.status === 'present' || att.status === 'half-day'
  ).length;

  const halfDayCount = this.attendance.filter(att => att.status === 'half-day').length;
  const totalPresent = presentDays - (halfDayCount * 0.5);

  this.performance.attendancePercentage = ((totalPresent / this.attendance.length) * 100).toFixed(2);
  return this.performance.attendancePercentage;
};

// Indexes
workerSchema.index({ farmer: 1, isActive: 1 });
workerSchema.index({ employmentType: 1 });

module.exports = mongoose.model('Worker', workerSchema);

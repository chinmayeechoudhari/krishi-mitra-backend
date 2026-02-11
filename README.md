# Krishi Expert - Backend Models Documentation

## Overview
This repository contains comprehensive Mongoose models for the **Krishi Expert** app - a MERN stack React Native application designed to help farmers manage their crops, connect with experts, and access market information.

## 📋 Table of Contents
- [Models Overview](#models-overview)
- [Installation](#installation)
- [Models Documentation](#models-documentation)
- [Usage Examples](#usage-examples)
- [Features Covered](#features-covered)

## 🗂️ Models Overview

### 1. **User Model** (`User.js`)
Handles farmer registration, profile management, and authentication.

**Key Features:**
- Basic farmer details (name, phone, email, password)
- Farm details (land size, location, soil type, water resources, electricity)
- Animal management
- Multi-language support
- Premium membership
- Password hashing with bcrypt
- OTP verification

### 2. **Crop Model** (`Crop.js`)
Manages complete crop lifecycle from planting to harvest.

**Key Features:**
- 7 crop growth phases (pre-sowing to physiological maturity)
- Problem tracking with media support (photo, voice, text)
- Phase-wise ratings and results
- Financial tracking (expenses, revenue, profit)
- Weather impact logging
- Progress percentage calculation
- Harvest details

### 3. **CommunityPost Model** (`CommunityPost.js`)
Facilitates farmer-to-farmer communication and knowledge sharing.

**Key Features:**
- Questions and answers system
- Media support (images, voice, video)
- Filtering by crop type, soil type, region
- Likes, comments, and engagement tracking
- Helpful marking system
- Moderation and reporting

### 4. **Expert Model** (`Expert.js`)
Manages agricultural experts and their profiles.

**Key Features:**
- Specialization and expertise areas
- Service types (chat, phone call, farm visit)
- Availability scheduling
- Rating and review system
- Premium expert designation
- Service area coverage
- Free minutes allocation

### 5. **Consultation Model** (`Consultation.js`)
Handles farmer-expert consultations.

**Key Features:**
- Three consultation types (chat, phone call, visit)
- Message history with media
- Scheduling and reminders
- Payment tracking
- Rating and feedback
- Follow-up consultations
- Solution documentation

### 6. **News Model** (`News.js`)
Delivers relevant agricultural news to farmers.

**Key Features:**
- Multiple news types (price updates, disease alerts, weather)
- Crop-specific filtering
- Region-based targeting
- Price change tracking
- Disease outbreak information
- Multi-language content
- Engagement metrics

### 7. **MarketPrice Model** (`MarketPrice.js`)
Tracks market prices across different mandis.

**Key Features:**
- Min, max, and modal prices
- Mandi-wise data
- Price trend analysis (daily, weekly, monthly)
- Arrival quantity tracking
- Quality grading
- Historical data reference

### 8. **Disease Model** (`Disease.js`)
Comprehensive disease database for crop management.

**Key Features:**
- Disease identification guides
- Symptoms by growth stage
- Treatment options (chemical, organic, biological)
- Prevention measures
- Economic impact assessment
- Seasonal occurrence patterns
- ML model integration support

### 9. **Notification Model** (`Notification.js`)
Manages all app notifications.

**Key Features:**
- Multiple notification types
- Priority levels
- Multi-channel support (push, SMS, email, in-app)
- Read status tracking
- Scheduled notifications
- Rich content support

### 10. **Worker Model** (`Worker.js`)
Manages farm workers (Future feature).

**Key Features:**
- Worker details and skills
- Attendance tracking
- Task assignments
- Wage management
- Payment history
- Performance metrics
- Document storage

### 11. **VoiceAssistant Model** (`VoiceAssistant.js`)
Tracks AI voice assistant interactions.

**Key Features:**
- Voice and text input support
- Intent recognition
- Action tracking
- Multi-language support
- Performance metrics
- User feedback collection
- Context management

## 🚀 Installation

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v5.0 or higher)

### Setup Steps

1. **Clone/Copy the models folder to your project:**
```bash
mkdir models
# Copy all model files to the models directory
```

2. **Install dependencies:**
```bash
npm install
```

3. **Create a `.env` file:**
```env
MONGODB_URI=mongodb://localhost:27017/krishi-expert
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRE=7d
PORT=5000
```

4. **Connect to MongoDB:**
```javascript
// config/database.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB Connected Successfully');
  } catch (error) {
    console.error('MongoDB Connection Error:', error);
    process.exit(1);
  }
};

module.exports = connectDB;
```

## 📖 Models Documentation

### User Model Fields

```javascript
{
  name: String,
  phoneNumber: String (unique),
  email: String (optional),
  password: String (hashed),
  farmDetails: {
    landSize: { value, unit },
    location: { address, coordinates, state, district },
    soilType: String,
    waterResources: [String],
    electricityTiming: { hoursPerDay, timeSlots },
    primaryCrops: [String]
  },
  animals: [{
    animalName: String,
    numberOfAnimals: Number,
    averageAge: { value, unit }
  }],
  preferences: {
    language: String,
    notifications: { email, sms, push }
  },
  isPremium: Boolean,
  totalProfit: Number
}
```

### Crop Model Phases

1. **Pre-Sowing / Planning Stage**
2. **Germination Stage**
3. **Seedling Establishment Stage**
4. **Vegetative Growth Stage**
5. **Flowering Stage**
6. **Fruit / Grain Formation Stage**
7. **Physiological Maturity Stage**

## 💡 Usage Examples

### Create a New User
```javascript
const { User } = require('./models');

const newUser = await User.create({
  name: "Ramesh Kumar",
  phoneNumber: "9876543210",
  email: "ramesh@example.com",
  password: "securePassword123",
  farmDetails: {
    landSize: { value: 5, unit: "acre" },
    location: {
      state: "Maharashtra",
      district: "Pune",
      coordinates: { latitude: 18.5204, longitude: 73.8567 }
    },
    soilType: "black",
    waterResources: ["borewell", "drip-irrigation"],
    electricityTiming: { hoursPerDay: 8 },
    primaryCrops: ["wheat", "rice"]
  }
});
```

### Add a New Crop
```javascript
const { Crop } = require('./models');

const newCrop = await Crop.create({
  farmer: userId,
  cropName: "Wheat",
  landAllocated: { value: 2, unit: "acre" },
  totalSaplings: 0,
  currentStage: "pre-sowing",
  totalDuration: 120, // days
  phases: [
    {
      phaseName: "pre-sowing",
      status: "in-progress",
      startDate: new Date()
    }
  ]
});
```

### Create a Community Post
```javascript
const { CommunityPost } = require('./models');

const post = await CommunityPost.create({
  author: userId,
  postType: "question",
  question: {
    title: "How to control aphids in wheat?",
    description: "I'm seeing small insects on my wheat plants...",
    tags: ["wheat", "pest-control", "aphids"]
  },
  content: {
    text: "Can someone help me identify and control these pests?",
    media: [{
      type: "image",
      url: "https://cloudinary.com/image.jpg"
    }]
  },
  filterCriteria: {
    cropType: "wheat",
    soilType: "black"
  }
});
```

### Track Market Prices
```javascript
const { MarketPrice } = require('./models');

const price = await MarketPrice.create({
  cropName: "Wheat",
  variety: "Lokwan",
  mandi: {
    name: "Pune APMC",
    location: {
      state: "Maharashtra",
      district: "Pune",
      city: "Pune"
    }
  },
  price: {
    min: 2000,
    max: 2200,
    modal: 2100,
    unit: "per-quintal"
  },
  arrival: {
    quantity: 500,
    unit: "quintal"
  }
});
```

## 🎯 Features Covered

### ✅ User Management
- Registration with farm and animal details
- Multi-language support (11 Indian languages)
- Premium membership
- Profile management

### ✅ Crop Management
- Complete crop lifecycle tracking
- 7-phase crop progress monitoring
- Problem logging with multimedia
- Financial tracking
- Weather impact recording

### ✅ Farmers Community
- Q&A platform
- Media sharing (image, voice, video)
- Smart filtering by crop/soil/region
- Engagement features (likes, comments)

### ✅ Expert Consultation
- Chat, call, and visit options
- Free minutes allocation
- Scheduling system
- Payment integration
- Rating and reviews

### ✅ News & Updates
- Price alerts
- Disease warnings
- Weather updates
- Government schemes
- Region-specific targeting

### ✅ Market Analysis
- Real-time mandi prices
- Price trend analysis
- Multiple mandi support
- Historical data

### ✅ Disease Management
- Comprehensive disease database
- Identification guides
- Treatment options
- Prevention measures

### ✅ AI Voice Assistant
- Voice and text input
- Multi-language support
- Context-aware responses
- Action tracking

### ✅ Notifications
- Push, SMS, email, in-app
- Priority-based delivery
- Scheduled notifications

### ✅ Worker Management (Future)
- Worker details
- Attendance tracking
- Wage management
- Performance metrics

## 🔐 Security Features

- Password hashing with bcrypt
- JWT token authentication support
- Phone number verification with OTP
- Input validation ready
- Secure password reset flow

## 📱 Multi-language Support

Supported languages:
- English (en)
- Hindi (hi)
- Marathi (mr)
- Tamil (ta)
- Telugu (te)
- Kannada (kn)
- Gujarati (gu)
- Punjabi (pa)
- Bengali (bn)
- Malayalam (ml)
- Odia (or)

## 🛠️ Next Steps

1. **Create Controllers** for each model to handle business logic
2. **Set up Routes** for API endpoints
3. **Implement Authentication** middleware
4. **Add Validation** middleware
5. **Set up File Upload** for images/documents
6. **Implement Socket.IO** for real-time chat
7. **Add Cron Jobs** for scheduled tasks
8. **Create API Documentation** (Swagger/Postman)

## 📄 License
MIT

## 👨‍💻 Author
Your Name - Krishi Expert Development Team

---

**Note:** These models are designed to be comprehensive and production-ready. Feel free to modify them according to your specific requirements.

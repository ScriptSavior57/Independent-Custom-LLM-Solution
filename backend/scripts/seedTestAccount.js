import dotenv from 'dotenv';
import { connectDB } from '../config/database.js';
import { User } from '../models/User.js';
import { hashAdminPassword } from '../services/adminAuthService.js';

dotenv.config();

const TEST_PHONE = '+12293048086';
const TEST_EMAIL = 'admin@test.com';
const TEST_PASSWORD = 'admin123';

async function createTestAccount() {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log('Connected to MongoDB');

    // Check if test user already exists
    let user = await User.findOne({
      $or: [
        { phoneNumber: TEST_PHONE },
        { adminEmail: TEST_EMAIL }
      ]
    });

    if (user) {
      console.log('Test account already exists. Updating...');
      
      // Update existing user to ensure admin access
      user.phoneNumber = TEST_PHONE;
      user.phoneVerified = true;
      user.isAdmin = true;
      user.adminEmail = TEST_EMAIL;
      user.adminPasswordHash = await hashAdminPassword(TEST_PASSWORD);
      user.adminRole = 'super_admin';
      user.isActive = true;
      
      await user.save();
      console.log('✅ Test account updated successfully!');
    } else {
      // Create new test user
      const adminPasswordHash = await hashAdminPassword(TEST_PASSWORD);
      
      user = await User.create({
        phoneNumber: TEST_PHONE,
        phoneVerified: true,
        isAdmin: true,
        adminEmail: TEST_EMAIL,
        adminPasswordHash: adminPasswordHash,
        adminRole: 'super_admin',
        isActive: true,
        freeTrialUsed: false,
        freeTrialMessagesUsed: 0
      });
      
      console.log('✅ Test account created successfully!');
    }

    console.log('\n📋 Test Account Details:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Phone Number: ${TEST_PHONE}`);
    console.log(`Admin Email: ${TEST_EMAIL}`);
    console.log(`Admin Password: ${TEST_PASSWORD}`);
    console.log(`Role: super_admin`);
    console.log(`User ID: ${user._id}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\n💡 You can now:');
    console.log('   1. Login as user with phone number: +12293048086');
    console.log('   2. Login as admin at /admin/login');
    console.log('      Email: admin@test.com');
    console.log('      Password: admin123');
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating test account:', error);
    process.exit(1);
  }
}

createTestAccount();

var db = require("../models");
const helper = require("../config/helper");
const { Op, where } = require("sequelize");
const jwt = require("jsonwebtoken");
const razorpay = require("../paymentGatway/razorpay");
const phonepe = require("../paymentGatway/phonepe");
const { sendEmail } = require("../config/helper");
const { sequelize } = require("../models"); // Import sequelize instance for using Sequelize.literal

const js2xmlparser = require("js2xmlparser");
const PDFDocument = require("pdfkit");
var path = require("path");
const fs = require("fs");

//Password Encryption
const bcrypt = require("bcrypt");
const res = require("express/lib/response");
const { decode } = require("jsonwebtoken");
const { raw } = require("body-parser");
const moment = require("moment");
let tokenBlacklist = [];
const XLSX = require("xlsx");

// called a model
const users = db.users;
const Subscription = db.subscriptions;
const Appointment = db.appointments;
const Headers = db.headers;
const Footers = db.footers;


const members = db.members;
const crypto = require("crypto");

const Razorpay = require("razorpay");
function nanoid() {
  const timestamp = Date.now();
  const randomNum = Math.floor(Math.random() * 1000000);
  return `receipt_${timestamp}_${randomNum}`;
}

const axios = require("axios");
const { Console, count } = require("console");
require("dotenv").config();
let rzp = new Razorpay({
  key_id: process.env.KEY_ID,
  key_secret: process.env.KEY_SECRET,
});

const User = db.users;
const Payment = db.payments;

module.exports = {
  /////////////////////////////User module ////////////

  //========================================== Common  ===========================================================

  refreshToken: async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) throw createError.BadRequest();
      const userId = await helper.verifyRefreshToken(refreshToken);

      const accessToken = await helper.signAccessToken(userId);
      const refToken = await helper.signRefreshToken(userId);
      res.send({ accessToken: accessToken, refreshToken: refToken });
    } catch (error) {
      next(error);
    }
  },

  logout: async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) throw createError.BadRequest();
      const userId = await helper.verifyRefreshToken(refreshToken);
      console.log(userId, "11111111111111111111111");
      client.DEL(userId, (err, val) => {
        if (err) {
          console.log(err.message);
          throw createError.InternalServerError();
        }
        console.log(val);
        res.sendStatus(204);
      });
    } catch (error) {
      next(error);
    }
  },

  getProfile: async (req, res) => {
    try {
      const getProfile = await db.users.findOne({
        where: {
          id: req.user.id,
        },
        attributes: { exclude: ["password"] },
      });
      if (!getProfile) {
        return helper.error403(res, " User Id not exit");
      }

      return helper.success(
        res,
        "Get Profile Successfully Received",
        getProfile
      );
    } catch (error) {
      console.log(error);
    }
  },
  changePassword: async (req, res) => {
    const userId = req.user.id;

    try {
      // Validate the required fields
      const required = {
        newPassword: req.body.newPassword,
        oldPassword: req.body.oldPassword,
      };
      const non_required = {};
      let requestData = await helper.vaildObject(required, non_required, res);

      // Fetch the user from the database
      const changepass = await db.users.findOne({
        where: { id: userId },
        raw: true,
      });

      if (!changepass) {
        return helper.error403(res, "User not found");
      }

      // Compare old password
      const isOldPasswordValid = await bcrypt.compare(
        requestData.oldPassword,
        changepass.password
      );

      if (!isOldPasswordValid) {
        return helper.error403(res, "Old password does not match");
      }

      // Ensure the new password is different from the old one
      if (requestData.oldPassword === requestData.newPassword) {
        return helper.error403(
          res,
          "New password must be different from old password"
        );
      }

      // Hash the new password and update it in the database
      const hash = await bcrypt.hash(requestData.newPassword, 10);

      await db.users.update({ password: hash }, { where: { id: userId } });

      // Return success response
      return helper.success(res, "Password changed successfully");
    } catch (error) {
      console.error(error); // Log the error for debugging
      return helper.error500(res, "Internal server error");
    }
  },

  dashboard: async (req, res) => {
    try {
      const id = req.user.id;
      const findRole = await db.users.findOne({ where: { id } });

      if (!findRole) {
        return helper.error403(res, "User not found");
      }

      const roleType = findRole.role_type;

      // Common query results
      const totalAppointment = await db.appointments.count();
      const totalLab = await db.users.count({ where: { role_type: "Lab" } });
      const totalUser = await db.users.count({ where: { role_type: "User" } });

      // Calculate dates for filtering
      const now = new Date();
      const oneDayAgo = new Date(now);
      oneDayAgo.setHours(oneDayAgo.getHours() - 24);

      const oneWeekAgo = new Date(now);
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      const oneMonthAgo = new Date(now);
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

      const oneYearAgo = new Date(now);
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      // Daily counts (records from the last 24 hours)
      const dailyTotalAppointment = await db.appointments.count({
        where: { createdAt: { [Op.gte]: oneDayAgo } },
      });
      const dailyTotalLab = await db.users.count({
        where: { role_type: "Lab", createdAt: { [Op.gte]: oneDayAgo } },
      });
      const dailyTotalUser = await db.users.count({
        where: { role_type: "User", createdAt: { [Op.gte]: oneDayAgo } },
      });

      // Weekly counts (records from the last 7 days)
      const weeklyTotalAppointment = await db.appointments.count({
        where: { createdAt: { [Op.gte]: oneWeekAgo } },
      });
      const weeklyTotalLab = await db.users.count({
        where: { role_type: "Lab", createdAt: { [Op.gte]: oneWeekAgo } },
      });
      const weeklyTotalUser = await db.users.count({
        where: { role_type: "User", createdAt: { [Op.gte]: oneWeekAgo } },
      });

      // Monthly counts (records from the last month)
      const monthlyTotalAppointment = await db.appointments.count({
        where: { createdAt: { [Op.gte]: oneMonthAgo } },
      });
      const monthlyTotalLab = await db.users.count({
        where: { role_type: "Lab", createdAt: { [Op.gte]: oneMonthAgo } },
      });
      const monthlyTotalUser = await db.users.count({
        where: { role_type: "User", createdAt: { [Op.gte]: oneMonthAgo } },
      });

      // Yearly counts (records from the last year)
      const yearlyTotalAppointment = await db.appointments.count({
        where: { createdAt: { [Op.gte]: oneYearAgo } },
      });
      const yearlyTotalLab = await db.users.count({
        where: { role_type: "Lab", createdAt: { [Op.gte]: oneYearAgo } },
      });
      const yearlyTotalUser = await db.users.count({
        where: { role_type: "User", createdAt: { [Op.gte]: oneYearAgo } },
      });

      let responseData = {};

      if (roleType === "Admin") {
        const totalAgency = await db.users.count({
          where: { role_type: "Agency" },
        });
        const totalSubscription = await db.users.count({
          where: { subscription_status: 0 },
        });
        responseData = {
          totalAppointment,
          totalLab,
          totalUser,
          dailyTotalAppointment,
          dailyTotalLab,
          dailyTotalUser,
          weeklyTotalAppointment,
          weeklyTotalLab,
          weeklyTotalUser,
          monthlyTotalAppointment,
          monthlyTotalLab,
          monthlyTotalUser,
          yearlyTotalAppointment,
          yearlyTotalLab,
          yearlyTotalUser,
          totalAgency,
          totalSubscription,
        };
      } else if (roleType === "Lab") {
        const totalUser = await db.appointments.count({
          where: { lab_id: id },
          distinct: true,
          col: "user_id",
        });

        const dailyTotalUser = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneDayAgo } },
          distinct: true,
          col: "user_id",
        });
        const weeklyTotalUser = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneWeekAgo } },
          distinct: true,
          col: "user_id",
        });
        const monthlyTotalUser = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneMonthAgo } },
          distinct: true,
          col: "user_id",
        });
        const yearlyTotalUser = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneYearAgo } },
          distinct: true,
          col: "user_id",
        });

        const totalAppointment = await db.appointments.count({
          where: { lab_id: id },
        });
        const dailyTotalAppointment = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneDayAgo } },
        });
        const weeklyTotalAppointment = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneWeekAgo } },
        });
        const monthlyTotalAppointment = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneMonthAgo } },
        });
        const yearlyTotalAppointment = await db.appointments.count({
          where: { lab_id: id, createdAt: { [Op.gte]: oneYearAgo } },
        });

        responseData = {
          totalAppointment,
          dailyTotalAppointment,
          weeklyTotalAppointment,
          monthlyTotalAppointment,
          yearlyTotalAppointment,
          totalUser,
          dailyTotalUser,
          weeklyTotalUser,
          monthlyTotalUser,
          yearlyTotalUser,
        };
      } else if (roleType === "Agency") {
        const totalLab = await db.users.count({ where: { agency_id: id } });
        const dailyTotalLab = await db.users.count({
          where: { agency_id: id, createdAt: { [Op.gte]: oneDayAgo } },
        });
        const weeklyTotalLab = await db.users.count({
          where: { agency_id: id, createdAt: { [Op.gte]: oneWeekAgo } },
        });
        const monthlyTotalLab = await db.users.count({
          where: { agency_id: id, createdAt: { [Op.gte]: oneMonthAgo } },
        });
        const yearlyTotalLab = await db.users.count({
          where: { agency_id: id, createdAt: { [Op.gte]: oneYearAgo } },
        });
        const totalLabId = await db.users.findAll({
          where: { agency_id: id },
          attributes: ["id"],
        });

        const labIds = totalLabId.map((lab) => lab.id);

        const totalUser = await db.appointments.count({
          where: { lab_id: labIds },
          distinct: true,
          col: "user_id",
        });

        const dailyTotalUser = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneDayAgo } },
          distinct: true,
          col: "user_id",
        });
        const weeklyTotalUser = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneWeekAgo } },
          distinct: true,
          col: "user_id",
        });
        const monthlyTotalUser = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneMonthAgo } },
          distinct: true,
          col: "user_id",
        });
        const yearlyTotalUser = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneYearAgo } },
          distinct: true,
          col: "user_id",
        });

        const totalAppointment = await db.appointments.count({
          where: { lab_id: labIds },
        });

        const dailyTotalAppointment = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneDayAgo } },
        });
        const weeklyTotalAppointment = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneWeekAgo } },
        });
        const monthlyTotalAppointment = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneMonthAgo } },
        });
        const yearlyTotalAppointment = await db.appointments.count({
          where: { lab_id: labIds, createdAt: { [Op.gte]: oneYearAgo } },
        });

        responseData = {
          totalUser,
          dailyTotalUser,
          weeklyTotalUser,
          monthlyTotalUser,
          yearlyTotalUser,
          totalAppointment,
          dailyTotalAppointment,
          weeklyTotalAppointment,
          monthlyTotalAppointment,
          yearlyTotalAppointment,
          totalLab,
          dailyTotalLab,
          weeklyTotalLab,
          monthlyTotalLab,
          yearlyTotalLab,
        };
      } else if (roleType === "User") {
        responseData = {
          totalAppointment,
          dailyTotalAppointment,
          weeklyTotalAppointment,
          monthlyTotalAppointment,
          yearlyTotalAppointment,
        };
      }

      return helper.success(
        res,
        "Dashboard Successfully Received",
        responseData
      );
    } catch (error) {
      console.error(error);
      return helper.error403(res, "Failed to fetch data");
    }
  },

  // dashboard: async (req, res) => {
  //   try {
  //     const id = req.user.id;
  //     const findRole = await db.users.findOne({ where: { id } });

  //     if (!findRole) {
  //       return helper.error403(res, "User not found");
  //     }

  //     const roleType = findRole.role_type;

  //     // Calculate dates for filtering
  //     const now = new Date();
  //     const timeFrames = {
  //       oneDayAgo: new Date(now.setHours(now.getHours() - 24)),
  //       oneWeekAgo: new Date(now.setDate(now.getDate() - 7)),
  //       oneMonthAgo: new Date(now.setMonth(now.getMonth() - 1)),
  //       oneYearAgo: new Date(now.setFullYear(now.getFullYear() - 1)),
  //     };

  //     // Function to get counts based on role
  //     const getCounts = async (role, filter = {}) => {
  //       const total = await db[role].count(filter);
  //       const daily = await db[role].count({ ...filter, where: { ...filter.where, createdAt: { [Op.gte]: timeFrames.oneDayAgo } } });
  //       const weekly = await db[role].count({ ...filter, where: { ...filter.where, createdAt: { [Op.gte]: timeFrames.oneWeekAgo } } });
  //       const monthly = await db[role].count({ ...filter, where: { ...filter.where, createdAt: { [Op.gte]: timeFrames.oneMonthAgo } } });
  //       const yearly = await db[role].count({ ...filter, where: { ...filter.where, createdAt: { [Op.gte]: timeFrames.oneYearAgo } } });

  //       return { total, daily, weekly, monthly, yearly };
  //     };

  //     let responseData = {};

  //     if (roleType === "Admin") {
  //       const [appointmentCounts, labCounts, userCounts, agencyCounts, subscriptionCounts] = await Promise.all([
  //         getCounts('appointments'),
  //         getCounts('users', { where: { role_type: "Lab" } }),
  //         getCounts('users', { where: { role_type: "User" } }),
  //         getCounts('users', { where: { role_type: "Agency" } }),
  //         getCounts('users', { where: { subscription_status: 0 } }),
  //       ]);

  //       responseData = {
  //         ...appointmentCounts,
  //         ...labCounts,
  //         ...userCounts,
  //         totalAgency: agencyCounts.total,
  //         totalSubscription: subscriptionCounts.total,
  //       };

  //     } else if (roleType === "Lab") {
  //       const userFilter = { where: { lab_id: id }, distinct: true, col: 'user_id' };
  //       const [appointmentCounts, userCounts] = await Promise.all([
  //         getCounts('appointments', { where: { lab_id: id } }),
  //         getCounts('appointments', userFilter),
  //       ]);

  //       responseData = { ...appointmentCounts, ...userCounts };

  //     } else if (roleType === "Agency") {
  //       const labIds = await db.users.findAll({ where: { agency_id: id }, attributes: ['id'] })
  //         .then(labs => labs.map(lab => lab.id));
  //       const userFilter = { where: { lab_id: labIds }, distinct: true, col: 'user_id' };

  //       const [appointmentCounts, labCounts, userCounts] = await Promise.all([
  //         getCounts('appointments', { where: { lab_id: labIds } }),
  //         getCounts('users', { where: { agency_id: id } }),
  //         getCounts('appointments', userFilter),
  //       ]);

  //       responseData = { ...appointmentCounts, ...labCounts, ...userCounts };

  //     } else if (roleType === "User") {
  //       const appointmentCounts = await getCounts('appointments', { where: { user_id: id } });
  //       responseData = { ...appointmentCounts };
  //     }

  //     return helper.success(res, "Dashboard Successfully Received", responseData);

  //   } catch (error) {
  //     console.error(error);
  //     return helper.error403(res, "Failed to fetch data");
  //   }
  // },

  completeProfile: async (req, res) => {
    try {
      const userId = req.user.id;

      // Check if the User ID is provided
      if (!userId) {
        return helper.error403(res, "User ID is required");
      }

      // Find the User by ID
      const findUser = await db.users.findOne({
        where: {
          id: userId,
        },
      });

      // If user not found, return error
      if (!findUser) {
        return helper.error403(res, "User not found");
      }

      // Construct the non_required object with fallback to findUser values
      const required = {};
      const non_required = {
        latitude: req.body.latitude || findUser.latitude,
        longitude: req.body.longitude || findUser.longitude,
        avatar: (req.files && req.files.avatar) || findUser.avatar,
        name: req.body.name || findUser.name,
        email: req.body.email || findUser.email,
        city: req.body.city || findUser.city,
        state: req.body.state || findUser.state,
        pincode: req.body.pincode || findUser.pincode,
        fullAddress: req.body.fullAddress || findUser.fullAddress,
        phone: req.body.phone || findUser.phone,
        age: req.body.age || findUser.age,
        gender: req.body.gender || findUser.gender,
      };

      // Validate the requestData
      let requestData = await helper.vaildObject({}, non_required, res);

      // Update the avatar if a new file is uploaded
      if (req.files && req.files.avatar) {
        requestData.avatar = await helper.imageUpload(
          req.files.avatar,
          "profile"
        );
      }

      // Check if the email is changing and if it already exists
      if (requestData.email && requestData.email !== findUser.email) {
        const existingUserWithEmail = await db.users.findOne({
          where: {
            email: requestData.email,
            id: { [db.Sequelize.Op.not]: userId }, // Exclude the current user
          },
        });

        if (existingUserWithEmail) {
          return helper.error403(res, "Email already exists");
        }
      }

      // Update the User with the new data
      await findUser.update(requestData);
      return helper.success(res, "User updated successfully");
    } catch (error) {
      console.error("Error updating User:", error);
      return helper.error403(res, "Failed to update User");
    }
  },

  // ============================================Agency Module ========================================================
  create_agency: async (req, res) => {
    try {
      const required = {
        name: req.body.name,
        email: req.body.email,
        user_name: req.body.user_name,
        role_type: "Agency",
        password: req.body.password,
      };
      const non_required = {
        emp_id: req.body.emp_id,
        avatar: req.files && req.files.avatar,
        discount: req.body.discount,
      };

      let requestData = await helper.vaildObject(required, non_required, res);
      if (req.files && req.files.avatar) {
        requestData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      // Check if email already exists
      const exitEmail = await db.users.findOne({
        where: {
          email: requestData.email,
        },
      });
      if (exitEmail) {
        return helper.error403(res, "Email already Exists");
      }

      // Check if user name already exists
      const exitUserName = await db.users.findOne({
        where: {
          user_name: requestData.user_name,
        },
      });
      if (exitUserName) {
        return helper.error403(res, "User Name already Exists");
      }

      // Hash the password
      const password = bcrypt.hashSync(req.body.password, 10);
      requestData.password = password;

      // Check if role type is not "Admin"
      if (requestData.role_type !== "Admin") {
        const agencyCreated = await db.users.create(requestData);
        const empId = `EMP-${agencyCreated.id}`;
        agencyCreated.emp_id = empId;
        await agencyCreated.save();

        // Send email with username and password
        const emailSubject = "Corporate Account Created";
        //   const emailBody = `
        //   <p>Dear ${requestData.name},</p>
        //   <p>Your agency account has been successfully created.</p>
        //            <p><strong>Email:</strong> ${requestData.email}</p>

        //   <p><strong>Username:</strong> ${requestData.user_name}</p>
        //   <p><strong>Password:</strong> ${req.body.password}</p>
        //   <p>Please change your password upon first login.</p>
        // `;

        const emailBody = `
        <!DOCTYPE html>
 <html lang="en">
 <head>
     <meta charset="UTF-8">
     <meta name="viewport" content="width=device-width, initial-scale=1.0">
     <title>Welcome to Jodo Health</title>
     <style>
         body {
             font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
             background-color: #f0f4f8;
             color: #333;
             margin: 0;
             padding: 0;
         }
         .container {
             width: 100%;
             max-width: 600px;
             margin: 40px auto;
             background-color: #ffffff;
             border-radius: 8px;
             box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
             overflow: hidden;
         }
         .header {
             background-color: #0056b3;
             color: #ffffff;
             padding: 30px 20px;
             text-align: center;
         }
         .header h1 {
             margin: 0;
             font-size: 26px;
             font-weight: bold;
         }
         .content {
             padding: 20px 30px;
             color: #555;
         }
         .content p {
             margin-bottom: 16px;
             font-size: 16px;
             line-height: 1.6;
         }
         .content p.strong {
             font-weight: bold;
             color: #333;
         }
         .credentials {
             background-color: #e9f3ff;
             padding: 20px;
             border-left: 4px solid #0056b3;
             border-radius: 4px;
             margin: 20px 0;
         }
         .credentials p {
             margin: 0 0 10px;
             font-size: 15px;
         }
         .credentials p strong {
             color: #0056b3;
         }
         .footer {
             background-color: #f7f7f7;
             padding: 20px;
             text-align: center;
             font-size: 14px;
             color: #777;
             border-top: 1px solid #ddd;
         }
         .footer a {
             color: #0056b3;
             text-decoration: none;
             font-weight: bold;
         }
     </style>
 </head>
 <body>
     <div class="container">
         <div class="header">
             <h1>Welcome to Jodo Health!</h1>
         </div>
         <div class="content">
         <p>Your account has been successfully created </p>
             <p>Pls find ur login credentials:</p>
             <div class="credentials">
                 <p><strong>User name:</strong> ${requestData.user_name}</p>
                 <p><strong>Email I’d:</strong> ${requestData.email}</p>
                 <p><strong>Password:</strong> ${req.body.password}</p>
             </div>
             <p>Please ensure to change your password upon your first login to enhance security.</p>
             <p>If you have any questions or need assistance, our support team is here to help you.</p>
         </div>
         <div class="footer">
             <p>Best regards,</p>
             <p><strong>Team Jodo Health</strong></p>
             <p><a href="https://www.jodohealth.com" target="_blank">www.jodohealth.com</a></p>
         </div>
     </div>
 </body>
 </html>
 
       `;
        await sendEmail(requestData.email, emailSubject, emailBody);

        return helper.success(
          res,
          "Agency successfully Created",
          agencyCreated
        );
      } else {
        return helper.error403(res, "Role Admin Not Allowed");
      }
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  getAllAgencyList: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;
      const search = req.query.search || "";
      // Query to get the interviews for the tottal page
      const totalCount = await db.users.count({
        where: {
          role_type: "Agency",
          user_status: {
            [Op.not]: 1,
          },
          [Op.or]: [
            { name: { [Op.like]: `%${search}%` } },
            { email: { [Op.like]: `%${search}%` } },
          ],
        },
      });

      // Query to get the interviews for the current page
      const findAgency = await db.users.findAll({
        where: {
          role_type: "Agency",
          user_status: {
            [Op.not]: 1,
          },
          [Op.or]: [
            { name: { [Op.like]: `%${search}%` } },
            { email: { [Op.like]: `%${search}%` } },
          ],
        },
        limit: limit,
        offset: offset,
        order: [["id", "DESC"]],
      });

      const AgencyCount = findAgency.length;
      const totalPages = Math.ceil(AgencyCount / limit);

      return helper.success(res, "Agency Successfully Received", {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: limit,
        findAgency: findAgency,
      });
    } catch (error) {
      console.log(error);
    }
  },

  getAgencyListBYId: async (req, res) => {
    try {
      const required = {};
      const non_required = {};
      let requestData = await helper.vaildObject(required, non_required, res);

      const findAgency = await db.users.findOne({
        where: {
          id: req.query.agenctId,
          role_type: "Agency",
        },
      });
      if (!findAgency) {
        return helper.error403(res, " Agency Id not exit");
      }

      return helper.success(res, "Agency Successfully Received", findAgency);
    } catch (error) {
      console.log(error);
    }
  },

  updateAgencyById: async (req, res) => {
    try {
      const agencyId = req.query.agencyId;

      // Check if the agency ID is provided
      if (!agencyId) {
        return helper.error403(res, "Agency ID is required");
      }

      // Find the agency by ID
      const findAgency = await db.users.findOne({
        where: {
          id: agencyId,
          role_type: "Agency",
        },
      });

      // If user not found, return error
      if (!findAgency) {
        return helper.error403(res, "Agency ID not found");
      }
      // Construct the updated data object
      const updatedData = {
        name: req.body.name || findAgency.name,
        email: req.body.email || findAgency.email,
        user_name: req.body.user_name || findAgency.user_name,
        avatar:
          req.files && req.files.avatar ? req.files.avatar : findAgency.avatar, // Use existing avatar if not provided
        discount: req.body.discount || findAgency.discount,
      };

      if (req.files && req.files.avatar) {
        updatedData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }

      // Check if the email is changing and if it already exists
      if (updatedData.email && updatedData.email !== findAgency.email) {
        const existingAgencyWithEmail = await db.users.findOne({
          where: {
            email: updatedData.email,
            id: { [db.Sequelize.Op.not]: agencyId }, // Exclude the current user
          },
        });

        if (existingAgencyWithEmail) {
          return helper.error403(res, "Email already exists");
        }
      }

      // Update the Agency with the new data
      await findAgency.update(updatedData);
      return helper.success(res, "Agency updated successfully");
    } catch (error) {
      console.error("Error updating agency:", error);
      return helper.error403(res, "Failed to update Agency");
    }
  },

  deactivateAgency: async (req, res) => {
    try {
      const agencyId = req.query.agencyId;

      // Check if the agency ID is provided
      if (!agencyId) {
        return helper.error403(res, "Agency ID is required");
      }

      // Find the agency by ID
      const data = await db.users.findOne({
        where: {
          id: agencyId,
          role_type: "Agency",
        },
        raw: true,
      });

      // If agency not found, return error
      if (!data) {
        return helper.error403(res, "Agency ID does not exist");
      }

      // Update the user status to deactivate the agency
      await db.users.update(
        { user_status: 1 },
        {
          where: {
            id: agencyId,
          },
        }
      );

      return helper.success(res, "Agency deactivated successfully", {});
    } catch (error) {
      console.error("Error deactivating agency:", error);
      return helper.error403(res, "Failed to deactivate agency");
    }
  },
  activateAgency: async (req, res) => {
    try {
      const agencyId = req.query.agencyId;

      // Check if the agency ID is provided
      if (!agencyId) {
        return helper.error403(res, "Agency ID is required");
      }

      // Find the agency by ID
      const data = await db.users.findOne({
        where: {
          id: agencyId,
          role_type: "Agency",
        },
        raw: true,
      });

      // If agency not found, return error
      if (!data) {
        return helper.error403(res, "Agency ID does not exist");
      }

      // Update the user status to deactivate the agency
      await db.users.update(
        { user_status: 0 },
        {
          where: {
            id: agencyId,
          },
        }
      );

      return helper.success(res, "Agency deactivated successfully", {});
    } catch (error) {
      console.error("Error deactivating agency:", error);
      return helper.error403(res, "Failed to deactivate agency");
    }
  },
  newPasswordAgency: async (req, res) => {
    const agencyId = req.query.agencyId;
    try {
      const required = {
        newPassword: req.body.newPassword,
      };
      const non_required = {};
      let requestData = await helper.vaildObject(required, non_required, res);

      const agency = await db.users.findOne({
        where: {
          id: agencyId,
          role_type: "Agency",
        },
        raw: true,
      });
      if (!agency) {
        return helper.error403(res, "Agency not found");
      }
      const hash = await bcrypt.hash(requestData.newPassword, 10);

      await db.users.update(
        {
          password: hash,
        },
        {
          where: {
            id: agencyId,
          },
        }
      );
      return helper.success(res, "Password changed successfully");
    } catch (error) {
      return helper.error403(res, error);
    }
  },

  // ============================================Lab Module ========================================================
  create_lab: async (req, res) => {
    try {
      const required = {
        name: req.body.name,
        email: req.body.email,
        user_name: req.body.user_name,
        role_type: "Lab",
        password: req.body.password,
        discount: req.body.discount,
      };
      const non_required = {
        emp_id: req.body.emp_id,
        avatar: req.files && req.files.avatar,
        lab_info_pdf: req.files && req.files.lab_info_pdf,
      };

      let requestData = await helper.vaildObject(required, non_required, res);
      console.log(required, "aaaaaaaaaaaaaaa");
      // return
      if (req.files && req.files.avatar) {
        requestData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      if (req.files && req.files.lab_info_pdf) {
        requestData.lab_info_pdf = helper.imageUpload(
          req.files.lab_info_pdf,
          "profile"
        );
      }
      // Check if email already exists
      const findRole = await db.users.findOne({
        where: {
          id: req.user.id,
        },
      });

      const exitEmail = await db.users.findOne({
        where: {
          email: requestData.email,
        },
      });
      if (exitEmail) {
        return helper.error403(res, "Email already Exists");
      }

      // Check if user name already exists
      const exitUserName = await db.users.findOne({
        where: {
          user_name: requestData.user_name,
        },
      });
      if (exitUserName) {
        return helper.error403(res, "User Name already Exists");
      }

      // Hash the password
      const password = bcrypt.hashSync(req.body.password, 10);
      requestData.password = password;
      console.log(requestData, "pppppppppppppppppppppp");
      // Check if role type is not "Admin"
      if (requestData.role_type !== "Admin") {
        const labCreated = await db.users.create(requestData);

        const empId = `EMP-${labCreated.id}`;
        const agencyId = findRole.id;
        labCreated.agency_id = agencyId;
        labCreated.emp_id = empId;
        await labCreated.save();
        console.log(labCreated, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
        // Send email with username and password
        const emailSubject = "Lab Account Created";
        /*const emailBody = `
        <p>Dear ${requestData.name},</p>
        <p>Your lab account has been successfully created.</p>
         <p><strong>Email:</strong> ${requestData.email}</p>
        <p><strong>Username:</strong> ${requestData.user_name}</p>
        <p><strong>Password:</strong> ${req.body.password}</p>
        <p>Please change your password upon first login.</p>
      `;
      */

        const emailBody = `
       <!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to Jodo Health</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #f0f4f8;
            color: #333;
            margin: 0;
            padding: 0;
        }
        .container {
            width: 100%;
            max-width: 600px;
            margin: 40px auto;
            background-color: #ffffff;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            overflow: hidden;
        }
        .header {
            background-color: #0056b3;
            color: #ffffff;
            padding: 30px 20px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 26px;
            font-weight: bold;
        }
        .content {
            padding: 20px 30px;
            color: #555;
        }
        .content p {
            margin-bottom: 16px;
            font-size: 16px;
            line-height: 1.6;
        }
        .content p.strong {
            font-weight: bold;
            color: #333;
        }
        .credentials {
            background-color: #e9f3ff;
            padding: 20px;
            border-left: 4px solid #0056b3;
            border-radius: 4px;
            margin: 20px 0;
        }
        .credentials p {
            margin: 0 0 10px;
            font-size: 15px;
        }
        .credentials p strong {
            color: #0056b3;
        }
        .footer {
            background-color: #f7f7f7;
            padding: 20px;
            text-align: center;
            font-size: 14px;
            color: #777;
            border-top: 1px solid #ddd;
        }
        .footer a {
            color: #0056b3;
            text-decoration: none;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Welcome to Jodo Health!</h1>
        </div>
        <div class="content">
        <p>Your account has been successfully created </p>
            <p>Pls find ur login credentials:</p>
            <div class="credentials">
                <p><strong>User name:</strong> ${requestData.user_name}</p>
                <p><strong>Email I’d:</strong> ${requestData.email}</p>
                <p><strong>Password:</strong> ${req.body.password}</p>
            </div>
            <p>Please ensure to change your password upon your first login to enhance security.</p>
            <p>If you have any questions or need assistance, our support team is here to help you.</p>
        </div>
        <div class="footer">
            <p>Best regards,</p>
            <p><strong>Team Jodo Health</strong></p>
            <p><a href="https://www.jodohealth.com" target="_blank">www.jodohealth.com</a></p>
        </div>
    </div>
</body>
</html>

      `;

        await sendEmail(requestData.email, emailSubject, emailBody);
        return helper.success(res, "Lab successfully Created", labCreated);
      } else {
        return helper.error403(res, "Role Admin Not Allowed");
      }
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  getAllLabList: async (req, res) => {
    try {
      const findRole = await db.users.findOne({
        where: {
          id: req.user.id,
        },
      });
      if (findRole.role_type == "Admin") {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        const search = req.query.search || "";
        // Query to get the interviews for the tottal page
        const totalCount = await db.users.count({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
          },
        });

        // Query to get the interviews for the current page
        const findLab = await db.users.findAll({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
          },
          limit: limit,
          offset: offset,
          order: [["id", "DESC"]],
        });

        const LabCount = findLab.length;
        const totalPages = Math.ceil(LabCount / limit);

        return helper.success(res, "Lab Successfully Received", {
          totalCount,
          totalPages,
          currentPage: page,
          pageSize: limit,
          findLab: findLab,
        });
      } else {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        const search = req.query.search || "";
        // Query to get the interviews for the tottal page
        const totalCount = await db.users.count({
          where: {
            role_type: "Lab",
            agency_id: req.user.id,
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
          },
        });

        // Query to get the interviews for the current page
        const findLab = await db.users.findAll({
          where: {
            role_type: "Lab",
            agency_id: req.user.id,
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
          },
          limit: limit,
          offset: offset,
        });

        const LabCount = findLab.length;
        const totalPages = Math.ceil(LabCount / limit);

        return helper.success(res, "Lab Successfully Received", {
          totalCount,
          totalPages,
          currentPage: page,
          pageSize: limit,
          findLab: findLab,
        });
      }
    } catch (error) {
      console.log(error);
    }
  },

  getLabListBYId: async (req, res) => {
    try {
      const required = {};
      const non_required = {};
      let requestData = await helper.vaildObject(required, non_required, res);

      const findLab = await db.users.findOne({
        where: {
          id: req.query.labId,
          role_type: "Lab",
        },
      });
      if (!findLab) {
        return helper.error403(res, " Lab Id not exit");
      }

      return helper.success(res, "Lab Successfully Received", findLab);
    } catch (error) {
      console.log(error);
    }
  },

  updateLabById: async (req, res) => {
    try {
      const labId = req.query.labId;

      // Check if the Lab ID is provided
      if (!labId) {
        return helper.error403(res, "Lab ID is required");
      }

      // Find the Lab by ID
      const findLab = await db.users.findOne({
        where: {
          id: labId,
          role_type: "Lab",
        },
      });

      // If user not found, return error
      if (!findLab.role_type) {
        return helper.error403(res, "Lab ID not found");
      }
      // Construct the updated data object
      const updatedData = {
        name: req.body.name || findLab.name,
        email: req.body.email || findLab.email,
        user_name: req.body.user_name || findLab.user_name,
        avatar:
          req.files && req.files.avatar ? req.files.avatar : findLab.avatar,
        lab_info_pdf:
          req.files && req.files.lab_info_pdf
            ? req.files.lab_info_pdf
            : findLab.lab_info_pdf,
        discount: req.body.discount || findLab.discount,
      };

      if (req.files && req.files.avatar) {
        updatedData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      if (req.files && req.files.lab_info_pdf) {
        updatedData.lab_info_pdf = helper.imageUpload(
          req.files.lab_info_pdf,
          "profile"
        );
      }

      // Check if the email is changing and if it already exists
      if (updatedData.email && updatedData.email !== findLab.email) {
        const existingLabWithEmail = await db.users.findOne({
          where: {
            email: updatedData.email,
            id: { [db.Sequelize.Op.not]: labId }, // Exclude the current user
          },
        });

        if (existingLabWithEmail) {
          return helper.error403(res, "Email already exists");
        }
      }

      // Update the Lab with the new data
      await findLab.update(updatedData);
      return helper.success(res, "Lab updated successfully");
    } catch (error) {
      console.error("Error updating Lab:", error);
      return helper.error403(res, "Failed to update Lab");
    }
  },

  deactivateLab: async (req, res) => {
    try {
      const labId = req.query.labId;

      // Check if the Lab ID is provided
      if (!labId) {
        return helper.error403(res, "Lab ID is required");
      }

      // Find the Lab by ID
      const data = await db.users.findOne({
        where: {
          id: labId,
          role_type: "Lab",
        },
        raw: true,
      });

      // If Lab not found, return error
      if (!data) {
        return helper.error403(res, "Lab ID does not exist");
      }

      // Update the user status to deactivate the Lab
      await db.users.update(
        { user_status: 1 },
        {
          where: {
            id: labId,
          },
        }
      );

      return helper.success(res, "Lab deactivated successfully", {});
    } catch (error) {
      console.error("Error deactivating Lab:", error);
      return helper.error403(res, "Failed to deactivate Lab");
    }
  },
  activateLab: async (req, res) => {
    try {
      const LabId = req.query.LabId;

      // Check if the agency ID is provided
      if (!LabId) {
        return helper.error403(res, "Lab ID is required");
      }

      // Find the Lab by ID
      const data = await db.users.findOne({
        where: {
          id: LabId,
        },
        raw: true,
      });

      // If Lab not found, return error
      if (!data) {
        return helper.error403(res, "Lab ID does not exist");
      }

      // Update the user status to deactivate the Lab
      await db.users.update(
        { user_status: 0 },
        {
          where: {
            id: LabId,
          },
        }
      );

      return helper.success(res, "Lab deactivated successfully", {});
    } catch (error) {
      console.error("Error deactivating Lab:", error);
      return helper.error403(res, "Failed to deactivate Lab");
    }
  },
  newPasswordLab: async (req, res) => {
    const labId = req.query.labId;
    try {
      const required = {
        newPassword: req.body.newPassword,
      };
      const non_required = {};
      let requestData = await helper.vaildObject(required, non_required, res);

      const lab = await db.users.findOne({
        where: {
          id: labId,
          role_type: "Lab",
        },
        raw: true,
      });
      if (!lab) {
        return helper.error403(res, "lab not found");
      }
      const hash = await bcrypt.hash(requestData.newPassword, 10);

      await db.users.update(
        {
          password: hash,
        },
        {
          where: {
            id: labId,
          },
        }
      );
      return helper.success(res, "Password changed successfully");
    } catch (error) {
      return helper.error403(res, error);
    }
  },

  // ---------------------------------User-Panel ---------------------------------------------
  createSubscription: async (req, res) => {
    const { user_id, lab_id, agency_id, transaction_id } = req.body;

    try {
      // Validate request data
      if (!user_id || !transaction_id) {
        return res.status(400).json({ error: "Required fields are missing" });
      }

      // Check if user exists
      const user = await users.findOne({ where: { id: user_id } });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Optionally check if lab or agency exists if they are provided
      if (lab_id) {
        const lab = await users.findOne({ where: { id: lab_id } });
        if (!lab) {
          return res.status(404).json({ error: "Lab not found" });
        }
      }

      if (agency_id) {
        const agency = await users.findOne({ where: { id: agency_id } });
        if (!agency) {
          return res.status(404).json({ error: "Agency not found" });
        }
      }

      // Calculate subscription_end date (6 months from subscription_start)
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(startDate.getMonth() + 6);

      const newSubscription = await Subscription.create({
        user_id,
        lab_id,
        agency_id,
        transaction_id,
        subscription_start: startDate,
        subscription_end: endDate,
      });

      return helper.success(res, "Subscription created successfully", {
        subscription: newSubscription,
      });
    } catch (error) {
      return helper.error403(res, error);
    }
  },
  createAppointment: async (req, res) => {
    try {
      const required = {
        user_id: req.user.id,
        lab_id: req.body.lab_id,
        appointment_date: req.body.appointment_date,
        member_id: req.body.member_id,
        prescription: req.body.prescription,
      };
      const non_required = {
        subscription_id: req.body.subscription_id || "none",
        prescription_image: req.files && req.files.prescription_image,
      };

      let requestData = await helper.vaildObject(required, non_required, res);

      // return
      if (req.files && req.files.prescription_image) {
        requestData.prescription_image = helper.imageUpload(
          req.files.prescription_image,
          "profile"
        );
      }

      const appointmentCreate = await Appointment.create(requestData);
      console.log(
        appointmentCreate.id,
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
      );
      const findAppointments = await Appointment.findOne({
        where: {
          id: appointmentCreate.id,
        },
      });

      const prescriptionImage = findAppointments.prescription_image 
  ? `${process.env.Base_Url}${findAppointments.prescription_image}`
  : 'No prescription image available';

      findLab = await User.findOne({
        where: {
          id: appointmentCreate.lab_id,
        },
      });
      const findMember = await members.findOne({
        where: {
          id: appointmentCreate.member_id,
        },
      });
      //Lab email
      const findUser = await User.findOne({
        where: {
          id: appointmentCreate.user_id,
        },
      });

      const emailSubject = "Lab Booking Confirmation ";
      const emailBody = `
      <!DOCTYPE html>
<html lang="en">
<head>
   <meta charset="UTF-8">
   <meta name="viewport" content="width=device-width, initial-scale=1.0">
   <title>Welcome to Jodo Health</title>
   <style>
       body {
           font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
           background-color: #f0f4f8;
           color: #333;
           margin: 0;
           padding: 0;
       }
       .container {
           width: 100%;
           max-width: 600px;
           margin: 40px auto;
           background-color: #ffffff;
           border-radius: 8px;
           box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
           overflow: hidden;
       }
       .header {
           background-color: #0056b3;
           color: #ffffff;
           padding: 30px 20px;
           text-align: center;
       }
       .header h1 {
           margin: 0;
           font-size: 26px;
           font-weight: bold;
       }
       .content {
           padding: 20px 30px;
           color: #555;
       }
       .content p {
           margin-bottom: 16px;
           font-size: 16px;
           line-height: 1.6;
       }
       .content p.strong {
           font-weight: bold;
           color: #333;
       }
       .credentials {
           background-color: #e9f3ff;
           padding: 20px;
           border-left: 4px solid #0056b3;
           border-radius: 4px;
           margin: 20px 0;
       }
       .credentials p {
           margin: 0 0 10px;
           font-size: 15px;
       }
       .credentials p strong {
           color: #0056b3;
       }
       .footer {
           background-color: #f7f7f7;
           padding: 20px;
           text-align: center;
           font-size: 14px;
           color: #777;
           border-top: 1px solid #ddd;
       }
       .footer a {
           color: #0056b3;
           text-decoration: none;
           font-weight: bold;
       }
   </style>
</head>
<body>
   <div class="container">
       <div class="header">
           <h1>Welcome to Jodo Health!</h1>
       </div>
       <div class="content">
           <p>Greetings from Jodo Health !!</p>
           <p>Your appointment is successfully booked</p>
           <p>Pls find the details </p>

           <div class="credentials">
           <p><strong>Customer name:</strong> ${findMember.name}</p>
           <p><strong>Age:</strong> ${findMember.age}</p>
           <p><strong>Date of appointment:</strong> ${findAppointments.appointment_date}</p>
            <p><strong>Lab Name:</strong> ${findLab.name}</p>
            <p><strong>Lab Address:</strong> ${findLab.fullAddress}</p>               
            <p><strong>Prescription/test details:</strong> ${findAppointments.prescription}</p>

            <p><strong>Prescription :</strong> 
    ${prescriptionImage 
      ? `<a href="${prescriptionImage}">${prescriptionImage}</a>`
      : 'No prescription image available'}
  </p>

           </div>
           <p>Kindly carry valid id proof and show this confirmation email at counter to avail services</p>
         
       </div>
       <div class="footer">
           <p>Best regards,</p>
           <p><strong>Team Jodo Health</strong></p>
           <p><a href="https://www.jodohealth.com" target="_blank">www.jodohealth.com</a></p>
       </div>
   </div>
</body>
</html>

     `;

      await sendEmail(findUser.email, emailSubject, emailBody);

      const labEmailSubject = "New Appointment Received";

    const labEmailBody = `
    <!DOCTYPE html>
<html lang="en">
<head>
 <meta charset="UTF-8">
 <meta name="viewport" content="width=device-width, initial-scale=1.0">
 <title>Welcome to Jodo Health</title>
 <style>
     body {
         font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
         background-color: #f0f4f8;
         color: #333;
         margin: 0;
         padding: 0;
     }
     .container {
         width: 100%;
         max-width: 600px;
         margin: 40px auto;
         background-color: #ffffff;
         border-radius: 8px;
         box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
         overflow: hidden;
     }
     .header {
         background-color: #0056b3;
         color: #ffffff;
         padding: 30px 20px;
         text-align: center;
     }
     .header h1 {
         margin: 0;
         font-size: 26px;
         font-weight: bold;
     }
     .content {
         padding: 20px 30px;
         color: #555;
     }
     .content p {
         margin-bottom: 16px;
         font-size: 16px;
         line-height: 1.6;
     }
     .content p.strong {
         font-weight: bold;
         color: #333;
     }
     .credentials {
         background-color: #e9f3ff;
         padding: 20px;
         border-left: 4px solid #0056b3;
         border-radius: 4px;
         margin: 20px 0;
     }
     .credentials p {
         margin: 0 0 10px;
         font-size: 15px;
     }
     .credentials p strong {
         color: #0056b3;
     }
     .footer {
         background-color: #f7f7f7;
         padding: 20px;
         text-align: center;
         font-size: 14px;
         color: #777;
         border-top: 1px solid #ddd;
     }
     .footer a {
         color: #0056b3;
         text-decoration: none;
         font-weight: bold;
     }
 </style>
</head>
<body>
 <div class="container">
     <div class="header">
         <h1>Welcome to Jodo Health!</h1>
     </div>
     <div class="content">
         <p>Greetings from Jodo Health !!</p>
         <p>Pls find the appointment booking details  </p>

         <div class="credentials">
         <p><strong>Customer name:</strong> ${findMember.name}</p>
         <p><strong>Age:</strong> ${findMember.age}</p>
         <p><strong>Date of appointment:</strong> ${findAppointments.appointment_date}</p>                 
          <p><strong>Prescription/test details:</strong> ${findAppointments.prescription}</p>
          <p><strong>Prescription :</strong> 
    ${prescriptionImage 
      ? `<a href="${prescriptionImage}">${prescriptionImage}</a>`
      : 'No prescription image available'}
  </p>
         </div>
         <p>Note :</p>
         <p>Kindly Bill as per the agreed discount and collect payment from customer.</p>
         <p>Reports needs to be handed over to the customer and uploaded in Jodo Health portalyou.</p>
     </div>
     <div class="footer">
         <p>Best regards,</p>
         <p><strong>Team Jodo Health</strong></p>
         <p><a href="https://www.jodohealth.com" target="_blank">www.jodohealth.com</a></p>
     </div>
 </div>
</body>
</html>

   `;

      // Send notification email to the admin
      await sendEmail(findLab.email, labEmailSubject, labEmailBody);

      return helper.success(res, "Appointment created successfully", {
        appointment: appointmentCreate,
      });
    } catch (error) {
      return helper.error403(res, error);
    }
  },

  // getAllAppointment: async (req, res) => {
  //   try {
  //     const { id } = req.user;
  //     const page = parseInt(req.query.page) || 1;
  //     const limit = parseInt(req.query.limit) || 10;
  //     const offset = (page - 1) * limit;
  //     const search = req.query.search || '';

  //     const findRole = await db.users.findOne({ where: { id } });

  //     if (!findRole) {
  //       return helper.error403(res, "User not found");
  //     }

  //     const isAdmin = findRole.role_type === "Admin";
  //     const whereClause = isAdmin ? {} : { lab_id: id };

  //     const totalCount = await db.appointments.count({ where: whereClause });

  //     const findAppointment = await db.appointments.findAll({
  //       where: whereClause,
  //       limit,
  //       offset,
  //       attributes: {
  //         include: [
  //           [
  //             db.sequelize.literal(
  //               '(SELECT phone FROM users WHERE users.id = appointments.user_id)'
  //             ),
  //             'user_number',
  //           ],
  //           [
  //             db.sequelize.literal(
  //               '(SELECT name FROM users WHERE users.id = appointments.lab_id)'
  //             ),
  //             'lab_name',
  //           ],
  //           [
  //             db.sequelize.literal(
  //               '(SELECT name FROM members WHERE members.id = appointments.member_id)'
  //             ),
  //             'member_name',
  //           ],
  //           [
  //             db.sequelize.literal(
  //               '(SELECT email FROM members WHERE members.id = appointments.member_id)'
  //             ),
  //             'member_email',
  //           ],
  //         ],
  //       },
  //     });

  //     const totalPages = Math.ceil(totalCount / limit);

  //     return helper.success(res, "Appointment Successfully Received", {
  //       totalCount,
  //       totalPages,
  //       currentPage: page,
  //       pageSize: limit,
  //       findAppointment,
  //     });
  //   } catch (error) {
  //     console.error(error);
  //     return helper.error403(res, "Failed to fetch appointments");
  //   }
  // },

  getAllAppointment: async (req, res) => {
    try {
      const { id } = req.user;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;
      // const search = req.query.search || '';
      const { search, startDate, endDate } = req.query;

      const findRole = await db.users.findOne({ where: { id } });

      if (!findRole) {
        return helper.error403(res, "User not found");
      }

      const isAdmin = findRole.role_type === "Admin";
      const whereClause = isAdmin
        ? {}
        : { [Op.or]: [{ lab_id: id }, { user_id: id }] };

      // Adding date filtering
      if (startDate && endDate) {
        whereClause.createdAt = {
          [Op.between]: [new Date(startDate), new Date(endDate)],
        };
      } else if (startDate) {
        whereClause.createdAt = {
          [Op.gte]: new Date(startDate),
        };
      } else if (endDate) {
        whereClause.createdAt = {
          [Op.lte]: new Date(endDate),
        };
      }

      const totalCount = await db.appointments.count({ where: whereClause });

      const findAppointment = await db.appointments.findAll({
        where: whereClause,
        limit,
        offset,
        order: [["id", "DESC"]],
        attributes: {
          include: [
            [
              db.sequelize.literal(
                "(SELECT phone FROM users WHERE users.id = appointments.user_id)"
              ),
              "user_number",
            ],
            [
              db.sequelize.literal(
                "(SELECT name FROM users WHERE users.id = appointments.lab_id)"
              ),
              "lab_name",
            ],
            [
              db.sequelize.literal(
                "(SELECT name FROM members WHERE members.id = appointments.member_id)"
              ),
              "member_name",
            ],
            [
              db.sequelize.literal(
                "(SELECT email FROM members WHERE members.id = appointments.member_id)"
              ),
              "member_email",
            ],
          ],
        },
      });

      const totalPages = Math.ceil(totalCount / limit);

      return helper.success(res, "Appointment Successfully Received", {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: limit,
        findAppointment,
      });
    } catch (error) {
      console.error(error);
      return helper.error403(res, "Failed to fetch appointments");
    }
  },

  getAppointmentBYId: async (req, res) => {
    try {
      const required = {
        appointment_id: req.query.appointment_id, // Ensure appointment_id is required
      };
      const non_required = {};

      let requestData = await helper.vaildObject(required, non_required, res);

      if (!requestData) {
        return;
      }

      const findAppointment = await db.appointments.findOne({
        where: {
          id: requestData.appointment_id,
        },
      });

      if (!findAppointment) {
        return helper.error403(res, "Appointment ID does not exist");
      }

      return helper.success(
        res,
        "Appointment Successfully Received",
        findAppointment
      );
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  updateAppointmentById: async (req, res) => {
    try {
      const appointmentId = req.query.appointment_id;

      if (!appointmentId) {
        return helper.error403(res, "Appointment ID is required");
      }

      const findAppointment = await db.appointments.findOne({
        where: {
          id: appointmentId,
        },
      });

      if (!findAppointment) {
        return helper.error403(res, "Appointment ID not found");
      }

      const updatedData = {
        price: req.body.price || findAppointment.price,
        upload_bill:
          req.files && req.files.upload_bill
            ? req.files.upload_bill
            : findAppointment.upload_bill,
        upload_report:
          req.files && req.files.upload_report
            ? req.files.upload_report
            : findAppointment.upload_report,
      };

      if (req.files && req.files.upload_bill) {
        updatedData.upload_bill = helper.imageUpload(
          req.files.upload_bill,
          "profile"
        );
      }

      if (req.files && req.files.upload_report) {
        updatedData.upload_report = helper.imageUpload(
          req.files.upload_report,
          "profile"
        );
      }

      // Update the appointment with the new data
      await findAppointment.update(updatedData);
      return helper.success(res, "Appointment updated successfully");
    } catch (error) {
      console.error("Error updating appointment:", error);
      return helper.error403(res, "Failed to update appointment");
    }
  },

  updateAppointmentStatusById: async (req, res) => {
    try {
      const appointmentId = req.query.appointment_id;

      if (!appointmentId) {
        return helper.error403(res, "Appointment ID is required");
      }

      const findAppointment = await Appointment.findOne({
        where: {
          id: appointmentId,
        },
      });

      if (!findAppointment) {
        return helper.error403(res, "Appointment ID not found");
      }

      const updatedData = {
        status: req.body.status || findAppointment.status,
      };

      await findAppointment.update(updatedData);

      return helper.success(res, "Appointment Status updated successfully");
    } catch (error) {
      console.error("Error updating appointment:", error);
      return helper.error403(res, "Failed to update appointment");
    }
  },

  getAllUser: async (req, res) => {
    try {
      const counta = await users.count({
        where: {
          role_type: "User",
        },
      });
      console.log(counta, "countacountacountacounta");
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;
      const search = req.query.search || "";
      const totalCount = await users.count({
        where: {
          role_type: "User",

          // [Op.or]: [
          //   { name: { [Op.like]: `%${search}%` } },
          //   { email: { [Op.like]: `%${search}%` } }
          // ]
        },
      });
      console.log(totalCount, "aaaaaaaaaa");
      const findUser = await db.users.findAll({
        where: {
          role_type: "User",
          // user_status: {
          //   [Op.not]: 1
          // },
          // [Op.or]: [
          //   { name: { [Op.like]: `%${search}%` } },
          //   { email: { [Op.like]: `%${search}%` } }
          // ]
        },
        limit: limit,
        offset: offset,
        order: [["id", "DESC"]],
      });

      const LabCount = findUser.length;
      const totalPages = Math.ceil(LabCount / limit);

      return helper.success(res, "User Successfully Received", {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: limit,
        findUser: findUser,
      });
    } catch (error) {
      console.log(error);
    }
  },

  // userListDownloadXml: async (req, res) => {
  //   try {
  //     const findUser = await db.users.findAll({
  //       where: {
  //         role_type: "User",
  //       },
  //       order: [['id', 'DESC']] 
  //     });

  //     const jsonData = findUser.map((user) => user.toJSON());
  //     const wb = XLSX.utils.book_new();
  //     const ws = XLSX.utils.json_to_sheet(jsonData);
  //     XLSX.utils.book_append_sheet(wb, ws, "Users");
  //     const filePath = path.join(__dirname, "users.xlsx");
  //     XLSX.writeFile(wb, filePath);
  //     res.setHeader(
  //       "Content-Type",
  //       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //     );
  //     res.setHeader("Content-Disposition", "attachment; filename=users.xlsx");

  //     res.sendFile(filePath, (err) => {
  //       if (err) {
  //         console.error("Error while sending file:", err);
  //         return res.status(500).send("Error downloading file");
  //       }

  //       // Optionally delete the file after sending it
  //       fs.unlink(filePath, (err) => {
  //         if (err) console.log("Failed to delete file:", err);
  //       });
  //     });

  //     // return helper.success(res, "User Xml List Successfully Download");
  //   } catch (error) {
  //     console.log(error);
  //   }
  // },

  userListDownloadXml: async (req, res) => {
    try {
      const id = req.user.id; // Assuming this is how you get the logged-in user's ID
      const findRole = await db.users.findOne({ where: { id } });
      
      if (!findRole) {
        return helper.error403(res, "User not found");
      }
  
      const roleType = findRole.role_type;
      let findUser = [];
  
      if (roleType === "Admin") {
        // Admin can download all users with role "User"
        findUser = await db.users.findAll({
          where: { role_type: "User" },
          order: [["id", "DESC"]],
        });
      } else if (roleType === "Agency") {
        // Agency can download users associated with labs under the agency
        const totalLabId = await db.users.findAll({
          where: { agency_id: id },
          attributes: ["id"],
        });
        const labIds = totalLabId.map((lab) => lab.id);
        
        const userToatlAppointmentId = await db.appointments.findAll({
          where: { lab_id: labIds },
          attributes: ["user_id"],
        });
        
        const userAppointmentIds = userToatlAppointmentId.map((appointment) => appointment.user_id);
  
        if (userAppointmentIds.length > 0) {
          findUser = await db.users.findAll({
            where: { id: userAppointmentIds },
            order: [["id", "DESC"]],
          });
        }
      } 
      else if(roleType === "Lab"){
        const userToatlAppointmentId = await db.appointments.findAll({
          where: { lab_id: id },
          attributes: ["user_id"],
        });
        
        const userAppointmentIds = userToatlAppointmentId.map((appointment) => appointment.user_id);
  
        if (userAppointmentIds.length > 0) {
          findUser = await db.users.findAll({
            where: { id: userAppointmentIds },
            order: [["id", "DESC"]],
          });
        }


      }else {
        return helper.error403(res, "You are not authorized to download this list");
      }
  
      if (findUser.length === 0) {
        return res.status(404).send("No users found for the current role.");
      }
  
      // Convert user data to JSON and create Excel file
      const jsonData = findUser.map((user) => user.toJSON());
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Users");
  
      const filePath = path.join(__dirname, "users.xlsx");
      XLSX.writeFile(wb, filePath);
  
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", "attachment; filename=users.xlsx");
  
      // Send the file for download
      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }
  
        // Optionally delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });
  
      // return helper.success(res, "User XML List Successfully Downloaded");
    } catch (error) {
      console.log("Error in userListDownloadXmlNew:", error);
      return res.status(500).send("An error occurred while processing the request.");
    }
  },
  

  agencyListDownloadXml: async (req, res) => {
    try {
      const findUser = await db.users.findAll({
        where: {
          role_type: "Agency",
        },
      });

      const jsonData = findUser.map((user) => user.toJSON());
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Users");

      const filePath = path.join(__dirname, "agency.xlsx"); // Changed file name to agency.xlsx
      XLSX.writeFile(wb, filePath);

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", "attachment; filename=agency.xlsx"); // Set the correct filename

      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }

        // Delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });
    } catch (error) {
      console.log("Error in agencyListDownloadXml:", error);
      return res
        .status(500)
        .send("An error occurred while processing your request.");
    }
  },

  // labListDownloadXml: async (req, res) => {
  //   try {
  //     const findUser = await db.users.findAll({
  //       where: {
  //         role_type: "Lab",
  //       },
  //       order: [['id', 'DESC']] 
  //     });

  //     const jsonData = findUser.map((user) => user.toJSON());
  //     const wb = XLSX.utils.book_new();
  //     const ws = XLSX.utils.json_to_sheet(jsonData);
  //     XLSX.utils.book_append_sheet(wb, ws, "Users");
  //     const filePath = path.join(__dirname, "labs.xlsx");

  //     XLSX.writeFile(wb, filePath);
  //     res.setHeader(
  //       "Content-Type",
  //       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //     );
  //     res.setHeader("Content-Disposition", "attachment; filename=labs.xlsx");

  //     res.sendFile(filePath, (err) => {
  //       if (err) {
  //         console.error("Error while sending file:", err);
  //         return res.status(500).send("Error downloading file");
  //       }

  //       // Optionally delete the file after sending it
  //       fs.unlink(filePath, (err) => {
  //         if (err) console.log("Failed to delete file:", err);
  //       });
  //     });

  //     // return helper.success(res, "User Xml List Successfully Download");
  //   } catch (error) {
  //     console.log(error);
  //   }
  // },


  labListDownloadXml: async (req, res) => {
    try {
      console.log(req.user.id,"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
      const id = req.user.id ;
      const findRole = await User.findOne({ where: { id } });
      if (!findRole) {
        return helper.error403(res, "User not found");
      }
      const roleType = findRole.role_type;
      let findUser;
      if (roleType === "Admin") {
        findUser = await db.users.findAll({
          where: { role_type: "Lab" },
          order: [["id", "DESC"]],
        });
      } else if (roleType === "Agency") {
        findUser = await db.users.findAll({
          where: {
            role_type: "Lab",
            agency_id: findRole.id, 
          },
          order: [["id", "DESC"]],
        });
      } else {
        return helper.error403(res, "You are not authorized to download this list");
      }
  
      let jsonData = [];
   
      if (findUser && findUser.length > 0) {
        jsonData = findUser.map((user) => user.toJSON());
      } else {
        jsonData = [{
          id: '', name: '', emp_id: '', email: '', user_name: '', role_type: '', gender: '', age: '', phone: '',
          avatar: '', lab_info_pdf: '', latitude: '', longitude: '', password: '', user_status: '', subscription_status: '',
          otp: '', otpSent: '', otpSentAt: '', city: '', state: '', pincode: '', fullAddress: '', resetPasswordToken: '',
          resetPasswordExpires: '', otpEmail: '', otpEmailSent: '', discount: '', agency_id: '', createdAt: '', updatedAt: ''
        }];
      }
  
      // Create the Excel file
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Labs");
  
      const filePath = path.join(__dirname, "labs.xls");
      XLSX.writeFile(wb, filePath);
  
      // Set headers and send the file
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", "attachment; filename=labs.xls");
  
      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }
  
        // Optionally delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });
    } catch (error) {
      console.log(error);
      return res.status(500).send("An error occurred");
    }
  },
  
  userSubscriptionListDownloadXml: async (req, res) => {
    try {
      const findUser = await db.users.findAll({
        where: {
          role_type: "User",
          subscription_status: "0",
        },
        order: [['id', 'DESC']] 
      });

      const jsonData = findUser.map((user) => user.toJSON());
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Users");
      const filePath = path.join(__dirname, "subscriptions.xlsx");
      XLSX.writeFile(wb, filePath);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=subscriptions.xlsx"
      );

      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }

        // Optionally delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });

      // return helper.success(res, "User Xml List Successfully Download");
    } catch (error) {
      console.log(error);
    }
  },

  userUnSubscriptionListDownloadXml: async (req, res) => {
    try {
      const findUser = await db.users.findAll({
        where: {
          role_type: "User",
          subscription_status: "1",
        },
        order: [['id', 'DESC']] 

      });

      const jsonData = findUser.map((user) => user.toJSON());
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Users");
      const filePath = path.join(__dirname, "Notsubscriptions.xlsx");
      XLSX.writeFile(wb, filePath);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=Notsubscriptions.xlsx"
      );

      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }

        // Optionally delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });

      // return helper.success(res, "User Xml List Successfully Download");
    } catch (error) {
      console.log(error);
    }
  },

  
  // userAppointmentListDownloadXml: async (req, res) => {
  //   try {
  //     const findAppointment = await db.appointments.findAll({
  //       order: [['id', 'DESC']],
  //       include: [
  //         {
  //           model: db.users,
  //           attributes: ['user_name', 'phone'], // Fetching user details
  //           as: 'user',
  //         },
  //         {
  //           model: db.users,
  //           attributes: ['user_name', 'fullAddress'], // Fetching lab details
  //           as: 'lab',
  //         },
  //         {
  //           model: db.members,
  //           attributes: ['name', 'phone'], // Fetching member details
  //           as: 'member',
  //         },
  //       ],
  //     });
  
  //     // Add a counter to increment the ID by 1 for each row
  //     let counter = 1;
  
  //     // Restructure the data to have the correct order of columns and increment the ID
  //     const jsonData = findAppointment.map((appointment) => {
  //       const appointmentData = appointment.toJSON();
  //       return {
  //         id: counter++, // Increment the ID by 1
  //         user_name: appointmentData.user ? appointmentData.user.user_name : null,
  //         user_phone: appointmentData.user ? appointmentData.user.phone : null,
  //         lab_name: appointmentData.lab ? appointmentData.lab.user_name : null,
  //         lab_fullAddress: appointmentData.lab ? appointmentData.lab.fullAddress : null,
  //         appointment_date: appointmentData.appointment_date,
  //         member_name: appointmentData.member ? appointmentData.member.name : null,
  //         member_phone: appointmentData.member ? appointmentData.member.phone : null,
  //         prescription: appointmentData.prescription,
  //         prescription_image: appointmentData.prescription_image,
  //         price: appointmentData.price,
  //         upload_bill: appointmentData.upload_bill,
  //         upload_report: appointmentData.upload_report,
  //         createdAt: appointmentData.createdAt,
  //         updatedAt: appointmentData.updatedAt,
  //       };
  //     });
  
  //     // Create an Excel workbook and worksheet
  //     const wb = XLSX.utils.book_new();
  //     const ws = XLSX.utils.json_to_sheet(jsonData);
  //     XLSX.utils.book_append_sheet(wb, ws, "Appointments");
  
  //     const filePath = path.join(__dirname, "Appointments.xlsx");
  //     XLSX.writeFile(wb, filePath);
  
  //     // Set response headers for Excel file download
  //     res.setHeader(
  //       "Content-Type",
  //       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  //     );
  //     res.setHeader(
  //       "Content-Disposition",
  //       "attachment; filename=Appointments.xlsx"
  //     );
  
  //     // Send the Excel file for download
  //     res.sendFile(filePath, (err) => {
  //       if (err) {
  //         console.error("Error while sending file:", err);
  //         return res.status(500).send("Error downloading file");
  //       }
  
  //       // Optionally delete the file after sending it
  //       fs.unlink(filePath, (err) => {
  //         if (err) console.log("Failed to delete file:", err);
  //       });
  //     });
  //   } catch (error) {
  //     console.log("Error in userAppointmentListDownloadXml:", error);
  //     res.status(500).send("An error occurred while processing the request.");
  //   }
  // },
  
  
  userAppointmentListDownloadXml: async (req, res) => {
    try {

      const id = req.user.id; // Assuming this is how you get the logged-in user's ID
      const findRole = await db.users.findOne({ where: { id } });
       
      if (!findRole) {
        return helper.error403(res, "User not found");
      }
  
      const roleType = findRole.role_type;

      let findAppointment = []
      if (roleType === "Admin") {
      findAppointment = await db.appointments.findAll({
        order: [['id', 'DESC']],
        include: [
          {
            model: db.users,
            attributes: ['user_name', 'phone'], // Fetching user details
            as: 'user',
          },
          {
            model: db.users,
            attributes: ['user_name', 'fullAddress'], // Fetching lab details
            as: 'lab',
          },
          {
            model: db.members,
            attributes: ['name', 'phone'], // Fetching member details
            as: 'member',
          },
        ],
      });
    }
    else if (roleType === "Agency") {
      const totalLabId = await db.users.findAll({
        where: { agency_id: id },
        attributes: ["id"],
      });
      const labIds = totalLabId.map((lab) => lab.id);

      findAppointment = await db.appointments.findAll({
        order: [['id', 'DESC']],
        where: { lab_id: labIds },
        include: [
          {
            model: db.users,
            attributes: ['user_name', 'phone'], // Fetching user details
            as: 'user',
          },
          {
            model: db.users,
            attributes: ['user_name', 'fullAddress'], // Fetching lab details
            as: 'lab',
          },
          {
            model: db.members,
            attributes: ['name', 'phone'], // Fetching member details
            as: 'member',
          },
        ],
      });
    }
    else if (roleType === "Lab") {
      findAppointment = await db.appointments.findAll({
        order: [['id', 'DESC']],
        where:{lab_id:id},
        include: [
          {
            model: db.users,
            attributes: ['user_name', 'phone'], // Fetching user details
            as: 'user',
          },
          {
            model: db.users,
            attributes: ['user_name', 'fullAddress'], // Fetching lab details
            as: 'lab',
          },
          {
            model: db.members,
            attributes: ['name', 'phone'], // Fetching member details
            as: 'member',
          },
        ],
      });
    }
      // Add a counter to increment the ID by 1 for each row
      let counter = 1;
  
      // Restructure the data to have the correct order of columns and increment the ID
      const jsonData = findAppointment.map((appointment) => {
        const appointmentData = appointment.toJSON();
        return {
          id: counter++, // Increment the ID by 1
          user_name: appointmentData.user ? appointmentData.user.user_name : null,
          user_phone: appointmentData.user ? appointmentData.user.phone : null,
          lab_name: appointmentData.lab ? appointmentData.lab.user_name : null,
          lab_fullAddress: appointmentData.lab ? appointmentData.lab.fullAddress : null,
          appointment_date: appointmentData.appointment_date,
          member_name: appointmentData.member ? appointmentData.member.name : null,
          member_phone: appointmentData.member ? appointmentData.member.phone : null,
          prescription: appointmentData.prescription,
          prescription_image: appointmentData.prescription_image,
          price: appointmentData.price,
          upload_bill: appointmentData.upload_bill,
          upload_report: appointmentData.upload_report,
          createdAt: appointmentData.createdAt,
          updatedAt: appointmentData.updatedAt,
        };
      });
  
      // Create an Excel workbook and worksheet
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(jsonData);
      XLSX.utils.book_append_sheet(wb, ws, "Appointments");
  
      const filePath = path.join(__dirname, "Appointments.xlsx");
      XLSX.writeFile(wb, filePath);
  
      // Set response headers for Excel file download
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=Appointments.xlsx"
      );
  
      // Send the Excel file for download
      res.sendFile(filePath, (err) => {
        if (err) {
          console.error("Error while sending file:", err);
          return res.status(500).send("Error downloading file");
        }
  
        // Optionally delete the file after sending it
        fs.unlink(filePath, (err) => {
          if (err) console.log("Failed to delete file:", err);
        });
      });
    } catch (error) {
      console.log("Error in userAppointmentListDownloadXml:", error);
      res.status(500).send("An error occurred while processing the request.");
    }
  },
  updateSubsciptionStatus: async (req, res) => {
    try {
      const userId = req.query.user_id;
      const subscriptionStatus =req.body.subscription_status
      if (!userId) {
        return helper.error403(res, "User ID is required");
      }

      console.log(userId, "111111111111111111111");
      const findUser = await db.users.findOne({
        where: {
          id: userId,
        },
      });

      if (!findUser) {
        return helper.error403(res, "User ID not found");
      }

      if (subscriptionStatus === 1) {
        const findAllMember = await db.members.findAll({
          where: {
            user_id: userId,
          },
        });

        // Delete all members associated with the user
        await db.members.destroy({
          where: {
            user_id: userId,
          },
        });

        console.log("All associated members deleted");
      }
      if (subscriptionStatus == 0){
        let userId = req.query.user_id;
      let saveOrderDetails = await Payment.create({
        userId,
        rpayCustomerId:"offline",
        orderId: "offline",
      });
      }
      const updatedData = {
        subscription_status: req.body.subscription_status,
      };

      await findUser.update(updatedData);
      return helper.success(res, " Subscription updated successfully");
    } catch (error) {
      console.error("Error updating appointment:", error);
      return helper.error403(res, "Failed to update appointment");
    }
  },
  createUserSubscription: async (req, res) => {

    const findMember = await db.members.count({
      where:{
        user_id:req.user.id
      }
    })
    console.log(findMember,"aaaaaaaaaaaaaaaaaaaaaaa")
    

    console.log(req.user.id, "User ID");
    console.log(req.body);

    // Find user by ID
    const findUser = await db.users.findOne({
      where: {
        id: req.user.id,
      },
    });

    // If user not found, return error
    if (!findUser) {
      return helper.error403(res, "ID not found");
    }

    const updatedData = {
      subscription_status: 0,
      // name: req.body.userData.name || findUser.name,
      // phone: req.body.userData.phone || findUser.phone,
    };

    try {
      // Update user data
      await findUser.update(updatedData);

      

      // Check if membersData is provided
      if (req.body.membersData) {
        const membersData = req.body.membersData;

        // Validate membersData
        if (!Array.isArray(membersData)) {
          return res
            .status(400)
            .json({ message: "membersData must be an array" });
        }

        
        if (membersData.length > 4 && findMember>4) {
          return res
            .status(400)
            .json({ message: "Cannot process more than 4 members at a time" });
        }

        // Add user_id to each member
        membersData.forEach((member) => {
          member.user_id = findUser.id;
        });

        // Save members data to the database
        const members = await db.members.bulkCreate(membersData);

        // Prepare the response object
        const response = {
          findUser: {
            id: findUser.id,
            name: findUser.name,
            role_type: findUser.role_type,
            gender: findUser.gender,
            age: findUser.age,
            phone: findUser.phone,
            avatar: findUser.avatar,
          },
          members: members,
        };

        return helper.success(
          res,
          "Subscription created successfully",
          response
        );
      } else {
        // If no membersData, prepare response without members
        const response = {
          findUser: {
            id: findUser.id,
            name: findUser.name,
            role_type: findUser.role_type,
            gender: findUser.gender,
            age: findUser.age,
            phone: findUser.phone,
            avatar: findUser.avatar,
          },
        };

        return helper.success(res, "User data updated successfully", response);
      }
    } catch (error) {
      console.error(error);
      return helper.error403(
        res,
        error.message || "An error occurred while creating the subscription"
      );
    }
  },

  getUserSubscription: async (req, res) => {
    try {
      const userId = req.user.id;
      const findMembers = await db.members.findAll({
        where: {
          user_id: userId,
        },
      });

      return helper.success(res, "Member List Successfully Received", {
        findMembers: findMembers,
      });
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  createOrder: async (req, res) => {
    try {
      let { amount, currency, rpayCustomerId } = req.body;

      let options = {
        amount: amount,
        currency,
        receipt: await helper.nanoid(),
      };
      let order = await rzp.orders.create(options);
      if (!order) {
        helper.error400(res, "Failed to create user order");
      }
      let userId = req.user.id;
      let saveOrderDetails = await Payment.create({
        userId,
        rpayCustomerId,
        orderId: order.id,
      });
      console.log(order, "User order details");
      console.log(saveOrderDetails, "user order details");
      return helper.success(res, "Order created successfully", order);
    } catch (error) {
      console.error("Order creation error:", error);
      return helper.error500(res, "Internal server error");
    }
  },
  verifyPayment: async (req, res) => {
    try {
      const startDate = new Date("2024-08-30 03:28:53"); // Convert to Date object
      const endDate = new Date(startDate); // Create a new Date object based on startDate
      endDate.setFullYear(startDate.getFullYear() + 1); // Add 1 year to the start date

      const currentDate = new Date();
      const remainingTime = endDate - currentDate; // Difference in milliseconds
      const remainingDays = Math.ceil(
        remainingTime / (1000 * 60 * 60 * 24)
      ).toString();

      let body = `${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`;
      let expectedSignature = crypto
        .createHmac("sha256", process.env.KEY_SECRET)
        .update(body.toString())
        .digest("hex");
      console.log(body, "aaaaaaaaaaa");
      if (expectedSignature === req.body.razorpaySignature) {
        const orderId = req.body.razorpayOrderId;
        const payment = await Payment.update(
          { status: "captured" },
          { where: { orderId: req.body.razorpayOrderId, status: "created" } }
        );

        const findUserId = await db.payments.findOne({ where: { orderId } });

        if (payment) {
          await User.update(
            { subscription_status: 0 },
            { where: { id: findUserId.userId } }
          );
          const findUser = await User.findOne({
            where: { id: findUserId.userId },
          });
          // Send email with username and password
          const emailSubject = "Subscription Status Notification";
          //   const emailBody = `
          //   <p>Dear ${findUser.name},</p>
          //   <p>Your Subscription has been successfully Activated.</p>
          //            <p><strong>Email:</strong> ${findUser.email}</p>

          //   <p><strong>Username:</strong> ${findUser.user_name}</p>
          //   <p><strong>Subscriptio Start Date:</strong> ${startDate}</p>
          //   <p><strong>Subscriptio End Date:</strong> ${endDate}</p>

          // `;

          const emailBody = `
      <!DOCTYPE html>
<html lang="en">
<head>
   <meta charset="UTF-8">
   <meta name="viewport" content="width=device-width, initial-scale=1.0">
   <title>Welcome to Jodo Health</title>
   <style>
       body {
           font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
           background-color: #f0f4f8;
           color: #333;
           margin: 0;
           padding: 0;
       }
       .container {
           width: 100%;
           max-width: 600px;
           margin: 40px auto;
           background-color: #ffffff;
           border-radius: 8px;
           box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
           overflow: hidden;
       }
       .header {
           background-color: #0056b3;
           color: #ffffff;
           padding: 30px 20px;
           text-align: center;
       }
       .header h1 {
           margin: 0;
           font-size: 26px;
           font-weight: bold;
       }
       .content {
           padding: 20px 30px;
           color: #555;
       }
       .content p {
           margin-bottom: 16px;
           font-size: 16px;
           line-height: 1.6;
       }
       .content p.strong {
           font-weight: bold;
           color: #333;
       }
       .credentials {
           background-color: #e9f3ff;
           padding: 20px;
           border-left: 4px solid #0056b3;
           border-radius: 4px;
           margin: 20px 0;
       }
       .credentials p {
           margin: 0 0 10px;
           font-size: 15px;
       }
       .credentials p strong {
           color: #0056b3;
       }
       .footer {
           background-color: #f7f7f7;
           padding: 20px;
           text-align: center;
           font-size: 14px;
           color: #777;
           border-top: 1px solid #ddd;
       }
       .footer a {
           color: #0056b3;
           text-decoration: none;
           font-weight: bold;
       }
   </style>
</head>
<body>
   <div class="container">
       <div class="header">
           <h1>Welcome to Jodo Health!</h1>
       </div>
       <div class="content">
           
           <p>We are excited to inform you that your account with Jodo Health has been successfully created.</p>
           <p>Here are your login credentials:</p>
           <div class="credentials">

             <p>Dear ${findUser.name},</p>
          <p>Your Subscription has been successfully Activated.</p>
                   <p><strong>Email:</strong> ${findUser.email}</p>
  
          <p><strong>Username:</strong> ${findUser.user_name}</p>
          <p><strong>Subscriptio Start Date:</strong> ${startDate}</p>
          <p><strong>Subscriptio End Date:</strong> ${endDate}</p>

           </div>
          <p>If you have any questions or need assistance, our support team is here to help you.</p>
       </div>
       <div class="footer">
           <p>Best regards,</p>
           <p><strong>Team Jodo Health</strong></p>
           <p><a href="https://www.jodohealth.com" target="_blank">www.jodohealth.com</a></p>
       </div>
   </div>
</body>
</html>

     `;

          await sendEmail(findUser.email, emailSubject, emailBody);

          helper.success(
            res,
            "Payment verified and subscription updated successfully"
          );
        } else {
          helper.error403(res, "Payment record not found or already processed");
        }
      } else {
        helper.error403(res, "Payment verification failed");
      }
    } catch (error) {
      console.error("Payment verification error:", error);
      return helper.error500(res, "Internal server error");
    }
  },

  webhookEventMonitor: async (req, res) => {
    try {
      const body = req.body;
      const razorpayWebhookSecret = process.env.WEBHOOK_SECRET;
      const payload = JSON.stringify(req.body);
      const expectedSignature = req.get("X-Razorpay-Signature");

      // Generate a signature to verify with the Razorpay signature
      const generateSignature = crypto
        .createHmac("sha256", razorpayWebhookSecret)
        .update(payload)
        .digest("hex");

      if (generateSignature === expectedSignature) {
        console.log("Webhook verified successfully");
        console.log("Received webhook event:", body.event);
        console.log("Webhook payload:", body.payload);

        // Handle the webhook event based on its type
        switch (body.event) {
          case "payment.captured":
            console.log("payment.captured:", body.payload.payment.entity);
            await Payment.update(
              { status: "captured" },
              { where: { orderId: body.payload.payment.entity.order_id } }
            );
            break;

          case "payment.failed":
            console.log("payment.failed:", body.payload.payment.entity);
            await Payment.update(
              { status: "failed" },
              { where: { orderId: body.payload.payment.entity.order_id } }
            );
            break;

          case "payment.refunded":
            console.log("payment.refunded:", body.payload.payment.entity);
            await Payment.update(
              { status: "refunded" },
              { where: { orderId: body.payload.payment.entity.order_id } }
            );
            break;

          case "payment.authorized":
            console.log("payment.authorized:", body.payload.payment.entity);
            await Payment.update(
              { status: "authorized" },
              { where: { orderId: body.payload.payment.entity.order_id } }
            );
            break;

          default:
            console.log("Unhandled event:", body.event);
        }
        helper.success(res, "Event handled successfully");
      } else {
        helper.error400(res, "Invalid signature");
      }
    } catch (error) {
      console.log("Error occurred:", error);
      helper.error500(res, "Internal server error");
    }
  },

  getPaymentDetail: async (req, res) => {
    try {
      const id = req.user.id;
      const findSubscription = await Payment.findOne({ where: { userId: id } });
      // const startDate = findSubscription.createdAt;
      // const endDate = new Date();
      // endDate.setFullYear(startDate.getFullYear() + 1);
      // const currentDate = new Date();
      // const remainingTime = endDate - currentDate; // Difference in milliseconds
      // const remainingDays = Math.ceil(remainingTime / (1000 * 60 * 60 * 24)).toString();;

      const startDate = new Date(findSubscription.createdAt); // Convert to Date object
      const endDate = new Date(startDate); // Create a new Date object based on startDate
      endDate.setFullYear(startDate.getFullYear() + 1); // Add 1 year to the start date

      const currentDate = new Date();
      const remainingTime = endDate - currentDate; // Difference in milliseconds
      const remainingDays = Math.ceil(
        remainingTime / (1000 * 60 * 60 * 24)
      ).toString();

      if (!findSubscription) {
        return helper.error403(res, "User not found");
      }

      if (findSubscription.orderId == "offline") {
        const subscription_status = "Active";

        let responseData = {
          status: subscription_status,
          remaining_day: remainingDays,
        };

        return helper.success(res, "Remaining Subscription Days", responseData);
      }

      if (findSubscription.status !== "created") {
        const subscription_status = "Active";

        let responseData = {
          status: subscription_status,
          remaining_day: remainingDays,
        };

        return helper.success(res, "Remaining Subscription Days", responseData);
      }
    } catch (error) {
      console.error(error);
      return helper.error403(res, "Failed to fetch data");
    }
  },

  userLabList: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;
      const search = req.query.search || "";

      const findUseSubscription = await db.users.findOne({
        where:{
          id:req.user.id
        }
      });
      console.log(findUseSubscription.subscription_status,"findUseSubscription.subscription_status")

      if (findUseSubscription.subscription_status == "0") {
        // Query to get the total count of labs with non-null fields
        console.log(await db.users.count({
          where: {
            role_type: "Lab"
          }
        }))
        
        const totalCount = await db.users.count({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
            latitude: { [Op.not]: null },
            longitude: { [Op.not]: null },
            city: { [Op.not]: null },
            state: { [Op.not]: null },
            pincode: { [Op.not]: null },
            fullAddress: { [Op.not]: null },

          },
        });

        // Query to get labs for the current page with non-null fields
        const findLab = await db.users.findAll({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
            latitude: { [Op.not]: null },
            longitude: { [Op.not]: null },
            city: { [Op.not]: null },
            state: { [Op.not]: null },
            pincode: { [Op.not]: null },
            fullAddress: { [Op.not]: null },
          },

          attributes: [
            "id",
            "name",
            "user_name",
            "avatar",
            "lab_info_pdf",
            "latitude",
            "longitude",
            "user_status",
            "subscription_status",
            "city",
            "state",
            "pincode",
            "fullAddress",
            "discount",
          ],
          limit: limit,
          offset: offset,
        });

        const LabCount = findLab.length;
        const totalPages = Math.ceil(totalCount / limit);

        return helper.success(res, "Lab Successfully Received", {
          totalCount,
          totalPages,
          currentPage: page,
          pageSize: limit,
          findLab: findLab,
        });
      } else {
        // Query to get the total count of labs with non-null fields
        const totalCount = await db.users.count({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
            latitude: { [Op.not]: null },
            longitude: { [Op.not]: null },
            city: { [Op.not]: null },
            state: { [Op.not]: null },
            pincode: { [Op.not]: null },
            fullAddress: { [Op.not]: null },
          },
        });

        // Query to get labs for the current page with non-null fields
        const findLab = await db.users.findAll({
          where: {
            role_type: "Lab",
            user_status: {
              [Op.not]: 1,
            },
            [Op.or]: [
              { name: { [Op.like]: `%${search}%` } },
              { email: { [Op.like]: `%${search}%` } },
            ],
            latitude: { [Op.not]: null },
            longitude: { [Op.not]: null },
            city: { [Op.not]: null },
            state: { [Op.not]: null },
            pincode: { [Op.not]: null },
            fullAddress: { [Op.not]: null },
          },

          attributes: [
            "id",
            "name",
            "user_name",
            "avatar",
            "latitude",
            "longitude",
            "user_status",
            "subscription_status",
            "city",
            "state",
            "pincode",
            "fullAddress",
          ],
          limit: limit,
          offset: offset,
        });

        const LabCount = findLab.length;
        const totalPages = Math.ceil(totalCount / limit);

        return helper.success(res, "Lab Successfully Received", {
          totalCount,
          totalPages,
          currentPage: page,
          pageSize: limit,
          findLab: findLab,
        });
      }
    } catch (error) {
      console.log(error);
      return helper.error(res, "Internal Server Error", 500);
    }
  },

  uploadHeader: async (req, res) => {
    try {
      const required = {
        avatar: req.files && req.files.avatar,
      };
      const non_required = {
      };

      let requestData = await helper.vaildObject(required, non_required, res);
      if (req.files && req.files.avatar) {
        requestData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      const countHeader = await db.headers.count();
      if(countHeader >= 1){
        return helper.success(
          res,
          "Kindly update the banner."
        );
      }

      else{       
       

        const headerCreate = await db.headers.create(requestData);
       
        return helper.success(  
          res,
          "Banner successfully Created",
          headerCreate
        );
      }
       
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  uploadFooter: async (req, res) => {
    try {
      const required = {
        avatar: req.files && req.files.avatar,
      };
      const non_required = {
      };

      let requestData = await helper.vaildObject(required, non_required, res);
      if (req.files && req.files.avatar) {
        requestData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }

      const countFooter = await db.footers.count();
      if(countFooter >= 1){
        return helper.success(
          res,
          "Kindly update the banner."
        );
      }
      else{
    
        const footerCreate = await db.footers.create(requestData);
       
        return helper.success(
          res,
          "Footer successfully Created",
          footerCreate
        );
      }
    } catch (error) {
      console.log(error);
      return helper.error500(res, "Internal Server Error");
    }
  },

  getAllUploadHeader: async (req, res) => {
    try {
  
      const findAllHeader = await db.headers.findAll(); 
  
      return helper.success(res, "Header Successfully Received", {
        findAllHeader
      });
    } catch (error) {
      console.log(error);
      return helper.error(res, "Internal Server Error", 500);
    }
  },

  getAllUploadFooter: async (req, res) => {
    try {
  
      const findAllFooter = await db.footers.findAll(); 
  
      return helper.success(res, "Footer Successfully Received", {
        findAllFooter
      });
    } catch (error) {
      console.log(error);
      return helper.error(res, "Internal Server Error", 500);
    }
  },

  updateUploadHeaderById: async (req, res) => {
    try {
      const headerId = req.query.headerId;
      if (!headerId) {
        return helper.error403(res, "Header ID is required");
      }
      const findHeader = await db.headers.findOne({
        where: {
          id: headerId,
        },
      });

      // If user not found, return error
      if (!findHeader) {
        return helper.error403(res, "Agency ID not found");
      }
      // Construct the updated data object
      const updatedData = {
        avatar:req.files && req.files.avatar ? req.files.avatar : findHeader.avatar,
      };

      if (req.files && req.files.avatar) {
        updatedData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      await findHeader.update(updatedData);
      return helper.success(res, "Header updated successfully");
    } catch (error) {
      console.error("Error updating agency:", error);
      return helper.error403(res, "Failed to update Header");
    }
  },

  updateUploadFooterById: async (req, res) => {
    try {
      const footerId = req.query.footerId;
      if (!footerId) {
        return helper.error403(res, "Footer ID is required");
      }
      const findFooter = await db.footers.findOne({
        where: {
          id: footerId,
        },
      });

      if (!findFooter) {
        return helper.error403(res, "Footer ID not found");
      }
      const updatedData = {
        avatar:req.files && req.files.avatar ? req.files.avatar : findFooter.avatar,
      };

      if (req.files && req.files.avatar) {
        updatedData.avatar = helper.imageUpload(req.files.avatar, "profile");
      }
      await findFooter.update(updatedData);
      return helper.success(res, "Footer updated successfully");
    } catch (error) {
      console.error("Error updating footer:", error);
      return helper.error403(res, "Failed to update Footer");
    }
  },
};

const Razorpay = require("razorpay");
const crypto = require("crypto");

const db = require('../models');
const helper = require('../config/helper'); 
const axios = require('axios'); 
require('dotenv').config();
// create new razorpay instance
let rzp = new Razorpay({
  key_id: process.env.KEY_ID,
  key_secret: process.env.KEY_SECRET,
});

const User = db.users;
const Payment = db.payments;
module.exports = {
  createOrder: async (req, res) => {
    try {
      let { amount, currency, rpayCustomerId } = req.body;

      let options = {
        amount: amount,
        currency,
        receipt: await helper.nanoid()
    };
        let order = await rzp.orders.create(options);
        if (!order) {
            helper.error400(res, "Failed to create user order")
        }
        let userId = req.user.id;
        let saveOrderDetails = await Payment.create({ userId, rpayCustomerId, orderId: order.id })
        console.log(order, "User order details");
        console.log(saveOrderDetails, "user order details");
        return helper.success(res, "Order created successfully",order);

    } catch (error) {
      console.error("Order creation error:", error);
      return helper.error500(res, "Internal server error");
    }
  },
  verifyPayment: async (req, res) => {
    try {
    //   let body = `${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`;
    let body = `${req.body.razorpayOrderId}`;

      let expectedSignature = crypto.createHmac('sha256', process.env.KEY_SECRET)
            .update(body.toString())
            .digest('hex');
            console.log(body,'aaaaaaaaaaa')
            if (expectedSignature === req.body.razorpaySignature) {
              console.log("Signature verified successfully");
  
            //   // Update payment status to 'captured'
            //   const payment = await Payment.update(
            //       { orderId: req.body.razorpayOrderId, status: 'created' },
            //       { status: 'captured' },
            //       { new: true }
            //   );

            const payment =  await Payment.update(
                { status: 'captured' },
                { where: { orderId: req.body.razorpayOrderId, status: 'created' } }
              );
  
console.log(payment,"aaaaaaaaa")
              if (payment) {
                  // Update user subscription status to subscribed (0)
                 
                  
                  await User.update(
                      { subscription_status: 0 },
                      { where: { id: payment.userId  } }
                  );
  
                  helper.success(res, "Payment verified and subscription updated successfully");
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
              case "payment.captured": // Sent when a payment is successfully captured
                  console.log("payment.captured:", body.payload.payment.entity);
                  await Payment.findOneAndUpdate(
                      { orderId: body.payload.payment.entity.order_id },
                      { status: "captured" },
                      { new: true }
                  );
                  break;

              case "payment.failed": // Sent when a payment fails
                  console.log("payment.failed:", body.payload.payment.entity);
                  await Payment.findOneAndUpdate(
                      { orderId: body.payload.payment.entity.order_id },
                      { status: "failed" },
                      { new: true }
                  );
                  break;

              case "payment.refunded": // Sent when a payment is refunded
                  console.log("payment.refunded:", body.payload.payment.entity);
                  await Payment.findOneAndUpdate(
                      { orderId: body.payload.payment.entity.order_id },
                      { status: "refunded" },
                      { new: true }
                  );
                  break;

              case "payment.authorized": // Sent when a payment is authorized
                  console.log("payment.authorized:", body.payload.payment.entity);
                  await Payment.findOneAndUpdate(
                      { orderId: body.payload.payment.entity.order_id },
                      { status: "authorized" },
                      { new: true }
                  );
                  break;

              default:
                  console.log("Unhandled event:", body.event);
          }
          helper.success(res, "Event handled successfully")
      } else {
          helper.error400(res, "Invalid signature")
      }
  } catch (error) {
      console.log("Error occurred:", error);
      helper.error500(res, "Internal server error");
  }
  },

//   getPaymentDetail: async (req, res) => {

//     try {
//       const id = req.user.id; 
//       const findRole = await db.users.findOne({ where: { id } });
  
//       if (!findRole) {
//         return helper.error403(res, "User not found");
//       }
  
//       // const roleType = findRole.role_type;
  
//       // // Common query results
//       // const totalAppointment = await db.appointments.count();
//       // const totalLab = await db.users.count({ where: { role_type: "Lab" } });
//       // const totalUser = await db.users.count({ where: { role_type: "User" } });


// const subscription_status = "Active"
// const RemainingDay = "132"

//       let responseData = {
//         status:subscription_status,
//         remaining_day:RemainingDay,
//       };
  
     
  
//       return helper.success(res, "Remaining Subscription Days", responseData);
  
//     } catch (error) {
//       console.error(error);
//       return helper.error403(res, "Failed to fetch data");
//     }
//   //   try {
//   //     let { userId } = req.body
//   //     userId = new ObjectId(userId)

//   //     const paymentDetail = await Payment.aggregate([
//   //         {
//   //             $match: {
//   //                 userId: userId,
//   //                 status: { $in: ["created", "active", "expired"] }
//   //             }
//   //         },
//   //         {
//   //             $addFields: {
//   //                 currentDate: new Date(),
//   //                 createdAtDate: { $toDate: '$createdAt' },
//   //                 oneYearLater: {
//   //                     $dateAdd: {
//   //                         startDate: { $toDate: '$createdAt' },
//   //                         unit: 'day',
//   //                         amount: 365
//   //                     }
//   //                 }
//   //             }
//   //         },
//   //         {
//   //             $addFields: {
//   //                 daysLeft: {
//   //                     $cond: [
//   //                         { $gte: ['$oneYearLater', '$currentDate'] },
//   //                         {
//   //                             $round: [
//   //                                 {
//   //                                     $divide: [
//   //                                         { $subtract: ['$oneYearLater', '$currentDate'] },
//   //                                         1000 * 60 * 60 * 24 // Convert milliseconds to days
//   //                                     ]
//   //                                 }
//   //                             ]
//   //                         },
//   //                         0
//   //                     ]
//   //                 },
//   //                 oneYearLaterLocalDate: {
//   //                     $dateToString: {
//   //                         format: "%Y-%m-%d %H:%M:%S",
//   //                         date: '$oneYearLater',
//   //                         timezone: "Asia/Kolkata" // Change to your local timezone
//   //                     }
//   //                 }
//   //             }
//   //         },
//   //         {
//   //             $sort: {
//   //                 createdAtDate: -1
//   //             }
//   //         },
//   //         {
//   //             $project: {
//   //                 status: 1,
//   //                 createdAt: 1,
//   //                 oneYearLater: 1,
//   //                 daysLeft: 1,
//   //                 subscriptionStatus: {
//   //                     $switch: {
//   //                         branches: [
//   //                             {
//   //                                 case: { $eq: ['$status', 'created'] },
//   //                                 then: {
//   //                                     $concat: [
//   //                                         'Subscription created. Days left: ',
//   //                                         { $toString: '$daysLeft' }
//   //                                     ]
//   //                                 }
//   //                             },
//   //                             {
//   //                                 case: { $eq: ['$status', 'active'] },
//   //                                 then: {
//   //                                     $concat: [
//   //                                         'Subscription active. Days left: ',
//   //                                         { $toString: '$daysLeft' }
//   //                                     ]
//   //                                 }
//   //                             },
//   //                             {
//   //                                 case: { $eq: ['$status', 'expired'] },
//   //                                 then: {
//   //                                     $concat: [
//   //                                         'Subscription expired. Days left: ',
//   //                                         { $toString: '$daysLeft' }
//   //                                     ]
//   //                                 }
//   //                             }
//   //                         ],
//   //                         default: 'Subscription expired or status not active'
//   //                     }
//   //                 }
//   //             }
//   //         }
//   //     ]);

//   //     paymentDetail.forEach(detail => {
//   //         if (detail.oneYearLater) {
//   //             detail.oneYearLater = moment(detail.oneYearLater).tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');
//   //         }
//   //         if (detail.createdAt) {
//   //             detail.createdAt = moment(detail.createdAt).tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');
//   //         }
//   //     });

//   //     console.log(paymentDetail, "user payment detail")
//   //     helper.success(res, "success", paymentDetail);
//   // } catch (err) {
//   //     console.log(err);
//   //     helper.error500(res, "Internal server error");
//   // }
//   },

getPaymentDetail: async (req, res) => {
  try {
      let { userId } = req.body;

      // SQL query to get payment details with equivalent logic
      const query = `
          SELECT 
              p.status,
              p.createdAt,
              DATE_ADD(p.createdAt, INTERVAL 365 DAY) AS oneYearLater,
              DATEDIFF(DATE_ADD(p.createdAt, INTERVAL 365 DAY), CURRENT_DATE()) AS daysLeft,
              CASE 
                  WHEN p.status = 'created' THEN CONCAT('Subscription created. Days left: ', DATEDIFF(DATE_ADD(p.createdAt, INTERVAL 365 DAY), CURRENT_DATE()))
                  WHEN p.status = 'active' THEN CONCAT('Subscription active. Days left: ', DATEDIFF(DATE_ADD(p.createdAt, INTERVAL 365 DAY), CURRENT_DATE()))
                  WHEN p.status = 'expired' THEN CONCAT('Subscription expired. Days left: ', DATEDIFF(DATE_ADD(p.createdAt, INTERVAL 365 DAY), CURRENT_DATE()))
                  ELSE 'Subscription expired or status not active'
              END AS subscriptionStatus
          FROM 
              Payment p
          WHERE 
              p.userId = ? 
              AND p.status IN ('created', 'active', 'expired')
          ORDER BY 
              p.createdAt DESC;
      `;

      // Execute the SQL query
      const paymentDetail = await sequelize.query(query, {
          replacements: [userId],
          type: QueryTypes.SELECT
      });

      // Formatting the dates according to the timezone
      paymentDetail.forEach(detail => {
          if (detail.oneYearLater) {
              detail.oneYearLater = moment(detail.oneYearLater).tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');
          }
          if (detail.createdAt) {
              detail.createdAt = moment(detail.createdAt).tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');
          }
      });

      console.log(paymentDetail, "user payment detail");
      helper.success(res, "success", paymentDetail);
  } catch (err) {
      console.log(err);
      helper.error500(res, "Internal server error");
  }
}

};

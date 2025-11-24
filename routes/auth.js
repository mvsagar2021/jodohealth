var express = require("express");
const authcontroller = require("../controllers/authcontroller");
var router = express.Router();

/* GET users listing. */
router.get("/", function (req, res, next) {
  res.send("Hello , I am admin");
});

/*               Create Admin Api                       */
router.get("/test", authcontroller.test);
router.post("/login", authcontroller.login);
router.post("/reset_password", authcontroller.reset_password)
router.post("/forgot_password", authcontroller.forgot_password)
router.get('/forget_page', authcontroller.get_forget_page);


router.post("/check-user", authcontroller.checkUserStatus);
router.post("/set-pin", authcontroller.setPin);
router.post("/login-pin", authcontroller.loginWithPin);
router.post("/verify-email-otp", authcontroller.verifyEmailOtp);



router.get("/user/lab/list", authcontroller.userLabList);
router.post("/contact-us", authcontroller.createContact);
router.post("/assist-me", authcontroller.getAssistMe);

router.get("/get-header-footer",authcontroller.getAllHeaderFooter);










module.exports = router;

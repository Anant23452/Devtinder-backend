const express = require("express");
const { userAuth } = require("../middlewares/auth");
const payementRoute = express.Router();
const razorpayInstance = require("../utils/razorpay")
const Payment = require("../models/payment")
const {membershipAmount}= require("../utils/constant")
payementRoute.post("/payment/create", userAuth, async (req, res) => {
    try {
        const { membershipType } = req.body;
        const { firstName, lastName, emailId } = req.user;

        if (!membershipAmount[membershipType]) {
            return res.status(400).json({ msg: "Invalid membership type" });
        }

        const order = await razorpayInstance.orders.create({
            amount: membershipAmount[membershipType] * 100,
            currency: "INR",
            receipt: "receipt_" + Date.now(),
            notes: {
                firstName,
                lastName,
                emailId,
                membershipType,
            },
        });

        // Save order details to MongoDB
        const payment = new Payment({
            userId: req.user._id,
            orderId: order.id,
            status: order.status,
            amount: order.amount,
            currency: order.currency,
            receipt: order.receipt,
            notes: order.notes,
        });

        const savedPayment = await payment.save();

        // Send saved payment details + public Razorpay keyId to the frontend
        res.json({ ...savedPayment.toJSON(), keyId: process.env.RAZORPAY_KEY_ID });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
});

payementRoute.post("/payment/webhook",async(req,res)=>{
    
})














module.exports = payementRoute
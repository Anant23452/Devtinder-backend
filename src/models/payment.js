const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        orderId: {
            type: String,
            required: true,
            unique: true,
        },
        paymentId: {
            type: String,
        },
        status: {
            type: String,
            enum: ["created", "authorized", "captured", "failed", "refunded"],
            default: "created",
        },
        amount: {
            type: Number,
            required: true,
            min: 1,
        },
        currency: {
            type: String,
            default: "INR",
        },
        receipt: {
            type: String,
            required: true,
        },
        notes: {
            firstName: {
                type: String,
            },
            lastName: {
                type: String,
            },
            emailId: {
                type: String,
            },
            membershipType: {
                type: String,
            },
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
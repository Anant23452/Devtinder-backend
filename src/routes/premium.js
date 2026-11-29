const express = require("express");
const { userAuth } = require("../middlewares/auth");
const payementRoute= express.Router();
payementRoute.post("/payment/create",userAuth, async(req,res)=>{
    
})














module.exports= payementRoute
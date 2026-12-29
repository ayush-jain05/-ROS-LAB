function generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function getOTPHtml(otp) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OTP Verification</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f4;">
    <div style="max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); overflow: hidden;">
        <div style="background-color: #4F46E5; padding: 30px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">Verify Your Email</h1>
        </div>
        <div style="padding: 40px 30px; text-align: center;">
            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                Hello there, <br><br>
                Thank you for registering! To complete your sign up, please use the following One-Time Password (OTP). This code is valid for 5 minutes.
            </p>
            <div style="background-color: #F3F4F6; border: 1px dashed #4F46E5; border-radius: 8px; padding: 20px; margin: 30px 0; display: inline-block;">
                <span style="font-size: 32px; font-weight: bold; color: #4F46E5; letter-spacing: 5px;">${otp}</span>
            </div>
            <p style="color: #666666; font-size: 14px; line-height: 1.5; margin-top: 20px;">
                If you didn't request this code, you can safely ignore this email.
            </p>
        </div>
        <div style="background-color: #F9FAFB; padding: 20px; text-align: center; border-top: 1px solid #E5E7EB;">
            <p style="color: #9CA3AF; font-size: 12px; margin: 0;">
                © 2024 ROS Interfaces. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>`;
}

function getPasswordResetOTPHtml(otp) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Password Reset OTP</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f4;">
    <div style="max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); overflow: hidden;">
        <div style="background-color: #DC2626; padding: 30px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">Reset Your Password</h1>
        </div>
        <div style="padding: 40px 30px; text-align: center;">
            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                Hello there, <br><br>
                We received a request to reset your password. Use the following One-Time Password (OTP) to proceed. This code is valid for 5 minutes.
            </p>
            <div style="background-color: #FEF2F2; border: 1px dashed #DC2626; border-radius: 8px; padding: 20px; margin: 30px 0; display: inline-block;">
                <span style="font-size: 32px; font-weight: bold; color: #DC2626; letter-spacing: 5px;">${otp}</span>
            </div>
            <p style="color: #666666; font-size: 14px; line-height: 1.5; margin-top: 20px;">
                If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.
            </p>
        </div>
        <div style="background-color: #F9FAFB; padding: 20px; text-align: center; border-top: 1px solid #E5E7EB;">
            <p style="color: #9CA3AF; font-size: 12px; margin: 0;">
                © 2024 ROS Interfaces. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>`;
}

module.exports = {
    generateOtp,
    getOTPHtml,
    getPasswordResetOTPHtml
};
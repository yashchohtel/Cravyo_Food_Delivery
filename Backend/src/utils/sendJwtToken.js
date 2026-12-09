// function to create send and store JWT token for user authentication
export const sendToken = (user, statusCode, res, message) => {

    // creating JWT token for the user
    const token = user.getJwtToken();

    // options for cookie
    const options = {
        httpOnly: true, // cookie is not accessible via JavaScript
        sameSite: "none", // Allow authenticated requests from the Netlify frontend.
        secure: true, // SameSite=None cookies must be sent over a secure context.
        maxAge: 7 * 24 * 60 * 60 * 1000 // Cookie expires in 7 days
    }

    const userData = {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        mobileNumber: user.mobileNumber,
        profileImage: user.profileImage,
        roles: user.roles,
        isDeliveryBoyActive: user.isDeliveryBoyActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };

    // send response with cookie
    res.status(statusCode).cookie("token", token, options).json({
        success: true,
        message,
        user: userData
    })

}

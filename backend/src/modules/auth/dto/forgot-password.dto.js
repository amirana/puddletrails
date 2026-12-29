import Joi from "joi";
import BaseDto from "../../../common/dto/base.dto.js";

class ForgotPasswordDto extends BaseDto {
    static schema = Joi.object({
        invitationId: Joi.string().pattern(/^[a-f0-9]{24}$/),
        email: Joi.string().email().lowercase().required(),
    });
}

export default ForgotPasswordDto;

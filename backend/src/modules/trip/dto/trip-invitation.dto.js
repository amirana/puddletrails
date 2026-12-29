import Joi from "joi";
import BaseDto from "../../../common/dto/base.dto.js";

export default class TripInvitationDto extends BaseDto {
    static schema = Joi.object({
        email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(322).required(),
        role: Joi.string().valid("viewer", "editor").required(),
        travelerId: Joi.string().hex().length(24),
    }).required();
}

export class InvitationParamsDto extends BaseDto {
    static schema = Joi.object({
        tripId: Joi.string().hex().length(24).required(),
        invitationId: Joi.string().hex().length(24).required(),
    });
}

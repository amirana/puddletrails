import Joi from "joi";
import BaseDto from "../../../common/dto/base.dto.js";

export class TravelerDto extends BaseDto {
    static schema = Joi.object({
        name: Joi.string().trim().min(1).max(80).required(),
    });
}

export class TravelerParamsDto extends BaseDto {
    static schema = Joi.object({
        tripId: Joi.string().hex().length(24).required(),
        travelerId: Joi.string().hex().length(24).required(),
    });
}

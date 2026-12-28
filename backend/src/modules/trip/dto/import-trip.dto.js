import Joi from "joi";
import BaseDto from "../../../common/dto/base.dto.js";
import CreateTripDto from "./create-trip.dto.js";
import { TravelerDto } from "./traveler.dto.js";
import CreateActivityDto from "../../itinerary/dto/create-activity.dto.js";
import CreateReservationDto from "../../reservation/dto/create-reservation.dto.js";
import CreateChecklistDto from "../../checklist/dto/create-checklist.dto.js";
import CreateChecklistItemDto from "../../checklist/dto/create-checklist-item.dto.js";
import UpdateBudgetDto from "../../budget/dto/update-budget.dto.js";
import CreateExpenseDto from "../../budget/dto/create-expense.dto.js";

const day = Joi.number().integer().min(1).max(366);

export default class ImportTripDto extends BaseDto {
    static schema = Joi.object({
        id: Joi.string().guid().required(),
        trip: CreateTripDto.schema.required(),
        travelers: Joi.array().items(TravelerDto.schema).required(),
        activities: Joi.array().items(CreateActivityDto.schema.keys({
            tripDay: day.required(),
            order: Joi.number().integer().min(0).required(),
        })).required(),
        reservations: Joi.array().items(CreateReservationDto.schema.keys({
            tripDayId: day.allow(null).default(null),
        })).required(),
        checklists: Joi.array().items(CreateChecklistDto.schema.keys({
            items: Joi.array().items(CreateChecklistItemDto.schema.keys({ completed: Joi.boolean() })).required(),
        })).required(),
        budget: UpdateBudgetDto.schema,
        expenses: Joi.array().items(CreateExpenseDto.schema).required(),
    }).required();
}

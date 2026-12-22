const getBudget = (tripId, session) =>
    session.request(`/api/trips/${tripId}/budget`);

const updateBudget = (tripId, budget, session) =>
    session.request(`/api/trips/${tripId}/budget`, {
        method: "PATCH",
        body: JSON.stringify(budget),
    });

const createExpense = (tripId, expense, session) =>
    session.request(`/api/trips/${tripId}/expenses`, {
        method: "POST",
        body: JSON.stringify(expense),
    });

const updateExpense = (tripId, expenseId, expense, session) =>
    session.request(`/api/trips/${tripId}/expenses/${expenseId}`, {
        method: "PATCH",
        body: JSON.stringify(expense),
    });

const deleteExpense = (tripId, expenseId, session) =>
    session.request(`/api/trips/${tripId}/expenses/${expenseId}`, {
        method: "DELETE",
    });

export { getBudget, updateBudget, createExpense, updateExpense, deleteExpense };

import { expect, test } from "@playwright/test";

// Jan 2027: a client typed her number wrong ("347020900") and the site took it
// as a foreign number; the booking went through with a number nobody answers.
test("the website refuses a mistyped phone number", async ({ request }) => {
  for (const phone of ["347020900", "+347020900", "+374 98 02090"]) {
    const response = await request.post("/api/booking", {
      data: {
        firstName: "Թեստ",
        lastName: "Համար",
        phone,
        selectedServiceIds: ["consultation-primary"],
        selectedSlot: { date: "2030-01-07", startTime: "12:00", endTime: "12:30" },
        comment: ""
      }
    });
    expect(response.status(), phone).toBe(400);
  }
});

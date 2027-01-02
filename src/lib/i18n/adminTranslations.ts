import type { BookingStatus } from "@/types/domain";
import type { CategoryKey, Language } from "./translations";

export type AdminErrorCode =
  | "generic"
  | "category_in_use"
  | "photo_consent_required"
  | "portfolio_consent_required"
  | "portfolio_subject_required"
  | "request_failed"
  | "validation_failed"
  | "invalid_time"
  | "invalid_date"
  | "time_range_invalid"
  | "break_outside_hours"
  | "breaks_overlap"
  | "duplicate_day"
  | "blocked_times_overlap"
  | "unauthorized"
  | "invalid_phone"
  | "client_phone_exists"
  | "client_not_found"
  | "booking_not_found"
  | "note_not_found"
  | "google_event_not_found"
  | "google_change_failed"
  | "photo_not_found"
  | "template_not_found"
  | "invalid_services"
  | "slot_unavailable"
  | "slot_taken"
  | "personal_event_time"
  | "booking_status_conflict"
  | "booking_not_started"
  | "reschedule_option_not_found"
  | "booking_not_owned_by_client"
  | "invalid_file_type"
  | "file_too_large"
  | "instagram_key_rejected"
  | "instagram_unavailable"
  | "file_required"
  | "unsupported_file"
  | "rows_required"
  | "import_file_empty"
  | "booking_id_required"
  | "unsupported_action"
  | "service_id_required"
  | "service_in_use"
  | "confirmation_required"
  | "client_ids_required"
  | "date_range_required"
  | "unsupported_export_format"
  | "client_id_required"
  | "storage_corrupted"
  | "reminder_time_in_quiet"
  | "client_rules_invalid"
  | "date_in_past";

export type AdminTranslation = {
  nav: Record<
    | "dashboard"
    | "calendar"
    | "bookings"
    | "clients"
    | "services"
    | "schedule"
    | "portfolio"
    | "blog"
    | "sms"
    | "settings"
    | "logout"
    | "openSite"
    | "more",
    string
  >;
  common: Record<
    | "admin"
    | "search"
    | "save"
    | "edit"
    | "delete"
    | "active"
    | "inactive"
    | "enabled"
    | "disabled"
    | "remove"
    | "loading"
    | "saved"
    | "none"
    | "all"
    | "add"
    | "cancel"
    | "close"
    | "details"
    | "amd"
    | "minutes"
    | "language",
    string
  >;
  dashboard: Record<
    | "title"
    | "subtitle"
    | "newRequests"
    | "todayBookings"
    | "upcomingBookings"
    | "cancelledBookings"
    | "quickActions"
    | "latestRequests"
    | "sameLogic"
    | "noShowBookings"
    | "monthRevenue"
    | "monthVisits",
    string
  >;
  calendar: Record<
    | "serviceSearch"
    | "serviceAllCategories"
    | "serviceChooseCategory"
    | "servicePickHint"
    | "servicesSelected"
    | "noServicesFound"
    | "statusConfirmedHint"
    | "googleEvent"
    | "googleAllDay"
    | "googleFree"
    | "googleEditTitle"
    | "googleEventName"
    | "googleRecurringHint"
    | "googleEditHint"
    | "googleSaved"
    | "googleDeleted"
    | "googleDeleteConfirm"
    | "googleSave"
    | "googleDelete"
    | "googleOpen"
    | "googleEventsTitle"
    | "googleSyncNow"
    | "googleSyncedAt"
    | "googleNeverSynced"
    | "googleSyncFailed"
    | "googleNotConfigured"
    | "googleSynced"
    | "title"
    | "subtitle"
    | "bookingCalendar"
    | "today"
    | "previousMonth"
    | "nextMonth"
    | "noBookingsThisDay"
    | "bookings"
    | "details"
    | "search"
    | "filterByStatus"
    | "filterByCategory"
    | "selectedDay"
    | "refresh"
    | "month"
    | "week"
    | "day"
    | "more"
    | "beautyCrm"
    | "addBooking"
    | "add"
    | "addWhat"
    | "addPersonalEvent"
    | "bookingMenuTitle"
    | "bookingMenuRepeat"
    | "bookingMenuRepeatHint"
    | "bookingMenuMove"
    | "bookingMenuMoveHint"
    | "bookingMenuDelete"
    | "bookingMenuDeleteHint"
    | "bookingMenuDeleteFuture"
    | "bookingMenuDeletePast"
    | "bookingMenuMoveSave"
    | "bookingMenuNewDate"
    | "bookingMenuNewTime"
    | "bookingMenuDuration"
    | "eventMenuMove"
    | "eventMenuMoveHint"
    | "eventMenuDelete"
    | "eventMenuDeleteHint"
    | "eventMenuDeleteNote"
    | "eventMenuDeleteGoogle"
    | "eventMenuDeleteRepeating"
    | "eventMenuMoveDay"
    | "eventMenuMoved"
    | "eventMenuDeleted"
    | "zoomTaller"
    | "zoomShorter"
    | "zoomWider"
    | "zoomNarrower"
    | "zoomReset"
    | "zoomHint"
    | "addPersonalEventHint"
    | "addClientBooking"
    | "addClientBookingHint"
    | "selectClient"
    | "newClient"
    | "date"
    | "time"
    | "service"
    | "confirmed"
    | "pendingConfirmation"
    | "searchClient"
    | "searchClientPlaceholder"
    | "noClientsFound"
    | "clientFoundByPhone"
    | "selectedClient"
    | "totalPrice"
    | "priceWithDiscount"
    | "blacklistWarning"
    | "changeClient"
    | "newClientHint"
    | "visits"
    | "freeSlot"
    | "breakTime"
    | "blockedTime"
    | "dayOff"
    | "freeSlots"
    | "summaryTitle"
    | "summaryTotal"
    | "summaryConfirmed"
    | "summaryPending"
    | "summaryCancelled"
    | "summaryCompleted"
    | "summaryFreeSlots"
    | "summaryFreeSlotsHint"
    | "previousPeriod"
    | "year"
    | "nextPeriod"
    | "summaryNoShow"
    | "endTime",
    string
  >;
  bookings: Record<
    | "title"
    | "subtitle"
    | "client"
    | "phone"
    | "services"
    | "date"
    | "time"
    | "duration"
    | "price"
    | "status"
    | "comment"
    | "createdAt"
    | "confirm"
    | "cancel"
    | "suggestAnotherTime"
    | "changeDateTime"
    | "callClient"
    | "filterByStatus"
    | "filterByDate"
    | "filterByCategory"
    | "searchPlaceholder"
    | "allStatuses"
    | "allCategories"
    | "allDates"
    | "list"
    | "googleEvent"
    | "telegramMessage"
    | "attendance"
    | "attendanceAwaiting"
    | "attendanceConfirmed"
    | "attendanceDeclined"
    | "attendanceNoResponse"
    | "attendanceNotAsked"
    | "cancellationReason"
    | "cancelledByClient"
    | "confirmedAt"
    | "cancelledAt"
    | "bookingId"
    | "markCompleted"
    | "createHistory"
    | "crmDetailsTitle"
    | "crmDetailsSubtitle"
    | "markNoShow"
    | "markCameAfterAll"
    | "noShowNotStarted",
    string
  >;
  clients: Record<
    | "auditActionMessage"
    | "auditActionArchive"
    | "auditActionRestore"
    | "title"
    | "subtitle"
    | "client"
    | "addClient"
    | "editClientCard"
    | "clientSaved"
    | "clientGroups"
    | "clearFilter"
    | "showingClients"
    | "clientsLabel"
    | "allClients"
    | "allClientsSubtitle"
    | "active"
    | "activeSubtitle"
    | "sleeping"
    | "sleepingSubtitle"
    | "lost"
    | "lostSubtitle"
    | "newClient"
    | "newSubtitle"
    | "withUpcomingBooking"
    | "withUpcomingBookingSubtitle"
    | "oneVisitClients"
    | "oneVisitClientsSubtitle"
    | "withoutBookings"
    | "withoutBookingsSubtitle"
    | "onlineBookingClients"
    | "onlineBookingClientsSubtitle"
    | "debtors"
    | "debtorsSubtitle"
    | "vip"
    | "vipSubtitle"
    | "dataConsent"
    | "marketingConsent"
    | "marketingYes"
    | "marketingNo"
    | "marketingUnknown"
    | "photosConsent"
    | "portfolioConsent"
    | "consentNotGiven"
    | "consentWithdrawn"
    | "consentJournal"
    | "consentJournalEmpty"
    | "consentKindData"
    | "consentKindMarketing"
    | "consentKindPhotos"
    | "consentKindPortfolio"
    | "consentGranted"
    | "consentRevoked"
    | "consentChannelWebsite"
    | "consentChannelClinic"
    | "consentPolicyOld"
    | "photosNoConsent"
    | "privacyRights"
    | "exportClientData"
    | "anonymizeClient"
    | "anonymizeTitle"
    | "anonymizeText"
    | "anonymizeConfirm"
    | "anonymizeButton"
    | "anonymizeDone"
    | "retentionDue"
    | "retentionFilter"
    | "auditTitle"
    | "auditSubtitle"
    | "auditEmpty"
    | "auditWhen"
    | "auditWho"
    | "auditWhat"
    | "auditClient"
    | "auditDetails"
    | "auditActionView"
    | "auditActionList"
    | "auditActionCreate"
    | "auditActionUpdate"
    | "auditActionDelete"
    | "auditActionExport"
    | "auditActionAnonymize"
    | "auditActionConsent"
    | "auditActionImport"
    | "auditTargetClient"
    | "auditTargetClients"
    | "auditTargetPhoto"
    | "auditTargetNote"
    | "auditTargetProcedure"
    | "auditTargetBooking"
    | "auditTargetPortfolio"
    | "auditTargetCalendar"
    | "auditTargetAudit"
    | "auditDeletedClient"
    | "consentPolicyVersion"
    | "discountPercent"
    | "discountManual"
    | "discountVip"
    | "discountBirthday"
    | "byRule"
    | "flagAuto"
    | "flagOn"
    | "flagOff"
    | "noDiscount"
    | "discountHint"
    | "blacklist"
    | "blacklistSubtitle"
    | "inactive"
    | "fullName"
    | "middleName"
    | "firstName"
    | "lastName"
    | "phone"
    | "email"
    | "comment"
    | "balance"
    | "debt"
    | "paid"
    | "totalDebt"
    | "debtSettled"
    | "debtSettleConfirm"
    | "debtHint"
    | "oldBalance"
    | "visitNotInHistory"
    | "visitAddPayment"
    | "discount"
    | "birthDate"
    | "address"
    | "status"
    | "nonVip"
    | "notBlacklisted"
    | "noDebt"
    | "sortBy"
    | "sortCreatedAt"
    | "sortName"
    | "sortLastVisitDate"
    | "sortBalance"
    | "notes"
    | "lastVisitDate"
    | "visitsCount"
    | "source"
    | "createdAt"
    | "updatedAt"
    | "searchPlaceholder"
    | "importFromExcel"
    | "exportExcel"
    | "exportAccess"
    | "download"
    | "chooseFile"
    | "preview"
    | "confirmImport"
    | "clearClients"
    | "selectAll"
    | "deselectAll"
    | "deleteSelected"
    | "selectedClients"
    | "confirmDelete"
    | "cancelDelete"
    | "yesDelete"
    | "noClientsSelected"
    | "deleteConfirmationText"
    | "deleteSuccess"
    | "deleteError"
    | "clientProfile"
    | "backToClients"
    | "overview"
    | "history"
    | "visits"
    | "procedures"
    | "preparations"
    | "bookings"
    | "addVisit"
    | "addProcedure"
    | "editProcedure"
    | "procedureFromHistory"
    | "addBooking"
    | "addNote"
    | "addPreparation"
    | "preparation"
    | "amount"
    | "unit"
    | "area"
    | "price"
    | "date"
    | "doctorNotes"
    | "procedureSaved"
    | "procedureDeleted"
    | "recordsPerPage"
    | "page"
    | "previous"
    | "next"
    | "emptyTab"
    | "editClient"
    | "added"
    | "updated"
    | "skipped"
    | "errors"
    | "phoneRequired"
    | "invalidPhone"
    | "duplicateClient"
    | "validationStatus"
    | "duplicateStatus"
    | "detectedColumns"
    | "mappedFields"
    | "firstTwentyRows"
    | "duplicateBehavior"
    | "updateExisting"
    | "skipDuplicates"
    | "totalRows"
    | "validRows"
    | "errorRows"
    | "duplicateRows"
    | "importSummary"
    | "noClients"
    | "photos"
    | "uploadPhoto"
    | "before"
    | "after"
    | "document"
    | "other"
    | "deletePhoto"
    | "invalidFileType"
    | "fileTooLarge"
    | "photoSaved"
    | "photoUploaded"
    | "photoDeleted"
    | "somethingWentWrong"
    | "validPhotoRequired"
    | "noPhotos"
    | "dropPhoto"
    | "savePhoto"
    | "fileHelp"
    | "selectedCountLabel"
    | "exportSectionTitle"
    | "exportSectionSubtitle"
    | "crmNotesTitle"
    | "crmNotesSubtitle"
    | "importantFlag"
    | "pinNote"
    | "noServicesFound"
    | "selectService",
    string
  >;
  services: Record<
    | "title"
    | "subtitle"
    | "addService"
    | "editService"
    | "deleteService"
    | "category"
    | "name"
    | "description"
    | "duration"
    | "price"
    | "active"
    | "save"
    | "priceAmd"
    | "durationMinutes"
    | "cancelEdit"
    | "nameHint"
    | "categoriesTitle"
    | "categoriesHint"
    | "addCategory"
    | "newCategory"
    | "saveCategories"
    | "moveUp"
    | "moveDown"
    | "servicesInCategory"
    | "search"
    | "allCategories"
    | "moveBeforeDelete"
    | "moveTo"
    | "deleteCategory"
    | "doneEditing",
    string
  >;
  schedule: Record<
    | "title"
    | "subtitle"
    | "workingDays"
    | "workingHours"
    | "breaks"
    | "blockedTime"
    | "dayOff"
    | "addBlockedTime"
    | "start"
    | "end"
    | "reason"
    | "saveWorkingHours"
    | "noBreaks",
    string
  >;
  portfolio: Record<
    | "filtersTitle"
    | "searchCaption"
    | "category"
    | "procedure"
    | "photoDate"
    | "noCategory"
    | "notChosen"
    | "allCategories"
    | "allProcedures"
    | "visibility"
    | "visibilityActive"
    | "visibilityHidden"
    | "dateFrom"
    | "dateTo"
    | "needsAttention"
    | "resetFilters"
    | "showingCount"
    | "emptyFiltered"
    | "bulkTitle"
    | "bulkHint"
    | "bulkChooseFiles"
    | "bulkDrop"
    | "bulkUploading"
    | "bulkDone"
    | "bulkFailed"
    | "bulkSubjectRequired"
    | "showOnSiteNow"
    | "selectPhoto"
    | "selectAllShown"
    | "clearSelection"
    | "selectedCount"
    | "bulkShow"
    | "bulkHide"
    | "bulkSetCategory"
    | "bulkDelete"
    | "confirmDelete"
    | "confirmBulkDelete"
    | "moveUp"
    | "moveDown"
    | "moveFirst"
    | "moveLast"
    | "dragHint"
    | "quickEdit"
    | "showOnSite"
    | "hideOnSite"
    | "fullEdit"
    | "cancelEdit"
    | "title"
    | "subtitle"
    | "addPhoto"
    | "editCaption"
    | "deletePhoto"
    | "changeOrder"
    | "active"
    | "imageUrl"
    | "caption"
    | "subject"
    | "subjectChoose"
    | "subjectNoClient"
    | "subjectHint"
    | "subjectMissing"
    | "subjectHidden"
    | "savePhoto"
    | "editPhoto",
    string
  >;
  settings: Record<
    | "checkOnMap"
    | "addressMapHint"
    | "title"
    | "subtitle"
    | "address"
    | "phone"
    | "instagram"
    | "telegramChatId"
    | "googleCalendarId"
    | "googleCalendarEnabled"
    | "bookingHorizonDays"
    | "minBookingLeadMinutes"
    | "saveSettings"
    | "doctorAbout"
    | "retentionYears"
    | "retentionHint"
    | "privacySection"
    | "backupsEncrypted"
    | "backupsNotEncrypted"
    | "clinicSection"
    | "clinicSectionHint"
    | "clinicName"
    | "doctorName"
    | "specialization"
    | "facebook"
    | "clientRulesTitle"
    | "clientRulesHint"
    | "newClientDays"
    | "activeDays"
    | "lostDays"
    | "vipAuto"
    | "vipMinVisits"
    | "vipMinSpent"
    | "vipDiscountPercent"
    | "blacklistAuto"
    | "blacklistNoShows"
    | "birthdayTitle"
    | "birthdayDiscountPercent"
    | "birthdayDiscountDays"
    | "zeroDisables"
    | "integrationWarning",
    string
  >;
  sms: Record<
    | "typeGroupMessage"
    | "typeScheduleChange"
    | "typeSmsAutoReply"
    | "title"
    | "subtitle"
    | "tabScheduled"
    | "tabArchive"
    | "tabTemplates"
    | "tabManual"
    | "tabSettings"
    | "provider"
    | "autoSend"
    | "statusMock"
    | "statusDemo"
    | "demoModeNote"
    | "demoNotSent"
    | "statusReal"
    | "autoSendOn"
    | "autoSendOff"
    | "safetyMockNote"
    | "safetyRealOffNote"
    | "client"
    | "phone"
    | "type"
    | "message"
    | "scheduledAt"
    | "status"
    | "sentAt"
    | "providerColumn"
    | "error"
    | "createdAt"
    | "actions"
    | "attempts"
    | "statusScheduled"
    | "statusSent"
    | "statusFailed"
    | "statusCancelled"
    | "statusSkipped"
    | "typeConfirmation"
    | "typeReminder"
    | "typeCancelled"
    | "typeRescheduled"
    | "typeBirthday"
    | "typeLoyalty"
    | "typeCustom"
    | "typeTelegramStartHelp"
    | "templatesHint"
    | "resetTemplate"
    | "smsLength"
    | "smsParts"
    | "templateLanguageHy"
    | "templateLanguageRu"
    | "templateLanguageEn"
    | "typePending"
    | "typeRescheduleOffer"
    | "typeReplyHint"
    | "typeAttendanceConfirmed"
    | "typeAttendanceAskReason"
    | "typeAttendanceReasonThanks"
    | "typeTelegramLinked"
    | "typeMarketingStopped"
    | "cancelSms"
    | "resend"
    | "sendNow"
    | "generateReminders"
    | "remindersGenerated"
    | "saved"
    | "manualSubtitle"
    | "filterLabel"
    | "filterAll"
    | "filterVip"
    | "filterActive"
    | "filterSleeping"
    | "filterNew"
    | "filterLost"
    | "filterUpcoming"
    | "filterBirthdayWeek"
    | "filterBirthdayMonth"
    | "chooseType"
    | "chooseTemplate"
    | "customMessage"
    | "customMessageHint"
    | "discount"
    | "preview"
    | "previewEmpty"
    | "send"
    | "selectedCount"
    | "selectClientsHint"
    | "confirmTitle"
    | "confirmText"
    | "recipients"
    | "resultDispatched"
    | "resultScheduled"
    | "resultSkipped"
    | "resultDuplicates"
    | "resultTotal"
    | "noRecipients"
    | "availableVariables"
    | "autoSendEnabled"
    | "autoSendEnabledHint"
    | "reminderEnabled"
    | "reminderOffsets"
    | "offsetSameDay"
    | "offset1"
    | "offset2"
    | "offset3"
    | "reminderTime"
    | "quietHours"
    | "quietHoursHint"
    | "quietFrom"
    | "quietTo"
    | "reminderTimeInQuiet"
    | "birthdayAutoEnabled"
    | "birthdayAutoHint"
    | "noScheduled"
    | "noLogs"
    | "refresh"
    | "sendNowDisabledNote"
    | "selectAll"
    | "deselectAll"
    | "sendDisabledReal"
    | "senderPhone"
    | "notConfigured",
    string
  >;
  channels: Record<
    | "title"
    | "hint"
    | "column"
    | "filterAll"
    | "saved"
    | "statusTitle"
    | "notConnected"
    | "connected"
    | "demoExplanation",
    string
  >;
  rating: Record<
    | "title"
    | "subtitle"
    | "rank"
    | "client"
    | "visits"
    | "spent"
    | "lastVisit"
    | "activeBadge"
    | "activeHint"
    | "topHint"
    | "empty"
    | "allClients"
    | "sortVisits"
    | "sortSpent"
    | "segment"
    | "segmentSleeping"
    | "segmentLost"
    | "segmentNew",
    string
  >;
  status: Record<BookingStatus, string>;
  categories: Record<CategoryKey, string>;
  weekdays: string[];
  login: Record<
    "passwordLabel" | "submit" | "hint" | "invalidPassword" | "tooManyAttempts" | "demoHint",
    string
  >;
  groupMessage: Record<
    | "open"
    | "title"
    | "recipients"
    | "byChannel"
    | "purpose"
    | "purposeOffer"
    | "purposeInfo"
    | "noConsentCount"
    | "text"
    | "textHint"
    | "send"
    | "sending"
    | "confirm"
    | "resultTitle"
    | "resultSummary"
    | "columnClient"
    | "columnChannel"
    | "columnResult"
    | "status_sent"
    | "status_sent_sms_fallback"
    | "status_queued"
    | "status_queuedOff"
    | "status_retrying"
    | "status_failed"
    | "status_skipped_no_consent"
    | "status_skipped_invalid_phone"
    | "status_skipped_archived"
    | "status_not_found"
    | "selectAllFiltered",
    string
  >;
  dayPlan: Record<
    | "noteAdd"
    | "noteTitleNew"
    | "noteTitleEdit"
    | "noteHint"
    | "noteText"
    | "noteWholeDay"
    | "noteFrom"
    | "noteTo"
    | "noteDelete"
    | "noteDeleteConfirm"
    | "noteSaved"
    | "noteDeleted"
    | "dayHoursOpen"
    | "dayHoursTitle"
    | "dayHoursHint"
    | "weeklyHours"
    | "weeklyOff"
    | "modeWorking"
    | "modeOff"
    | "specialHours"
    | "workStart"
    | "workEnd"
    | "breaks"
    | "addBreak"
    | "removeBreak"
    | "reason"
    | "resetWeekly"
    | "save"
    | "saved"
    | "changedBadge"
    | "offBadge"
    | "affectedTitle"
    | "affectedHint"
    | "notifyClients"
    | "confirmMove"
    | "back"
    | "resultTitle"
    | "resultMoved"
    | "noBookingLink"
    | "status_not_notified"
    | "status_not_cancelled"
    | "columnVisit",
    string
  >;
  clientsBulk: Record<
    | "tabAll"
    | "tabOnline"
    | "tabDoctor"
    | "tabArchive"
    | "tabsLabel"
    | "originOnline"
    | "originDoctor"
    | "archiveHint"
    | "archivedAt"
    | "remove"
    | "confirmRemove"
    | "removed"
    | "restore"
    | "restored"
    | "blacklistAdd"
    | "blacklistRemove"
    | "confirmBlacklist"
    | "blacklisted"
    | "unblacklisted"
    | "removeInactive"
    | "confirmRemoveInactive"
    | "noInactive"
    | "deleteForever",
    string
  >;
  errors: Record<AdminErrorCode, string>;
};

export const adminTranslations: Record<Language, AdminTranslation> = {
  hy: {
    nav: {
      dashboard: "Վահանակ",
      calendar: "Օրացույց",
      bookings: "Գրանցումներ",
      clients: "Հաճախորդներ",
      services: "Ծառայություններ",
      schedule: "Գրաֆիկ",
      portfolio: "Պորտֆոլիո",
      blog: "Բլոգ",
      sms: "SMS",
      settings: "Կարգավորումներ",
      logout: "Դուրս գալ",
      openSite: "Բացել կայքը",
      more: "Ավելին"
    },
    common: {
      admin: "Կառավարման վահանակ",
      search: "Որոնել",
      save: "Պահպանել",
      edit: "Խմբագրել",
      delete: "Ջնջել",
      active: "Ակտիվ",
      inactive: "Անջատված",
      enabled: "Միացված",
      disabled: "Անջատված",
      remove: "Հեռացնել",
      loading: "Բեռնվում է...",
      saved: "Պահպանված է",
      none: "չկա",
      all: "Բոլորը",
      add: "Ավելացնել",
      cancel: "Չեղարկել",
      close: "Փակել",
      details: "Մանրամասներ",
      amd: "AMD",
      minutes: "րոպե",
      language: "Լեզու"
    },
    dashboard: {
      title: "Վահանակ",
      subtitle: "Գրանցումների, հաստատումների և արագ գործողությունների ընդհանուր պատկեր։",
      newRequests: "Նոր հայտեր",
      todayBookings: "Այսօրվա գրանցումներ",
      upcomingBookings: "Առաջիկա գրանցումներ",
      cancelledBookings: "Չեղարկված գրանցումներ",
      quickActions: "Արագ գործողություններ",
      latestRequests: "Վերջին հայտերը",
      sameLogic: "Գործողությունները օգտագործում են նույն բիզնես տրամաբանությունը, ինչ Telegram կոճակները։",
      noShowBookings: "Չներկայացած",
      monthRevenue: "Եկամուտ այս ամիս",
      monthVisits: "Այցեր այս ամիս"
    },
    calendar: {
      serviceSearch: "Որոնել ծառայություն",
      serviceAllCategories: "Բոլորը",
      serviceChooseCategory: "Ընտրեք կատեգորիան",
      servicePickHint: "Ընտրեք կատեգորիա կամ որոնեք անունով։",
      servicesSelected: "Ընտրված է՝ {count}",
      noServicesFound: "Ծառայություն չի գտնվել",
      statusConfirmedHint: "Բժշկի ավելացրած գրանցումը միանգամից հաստատվում է։ Անհրաժեշտության դեպքում ընտրեք «Սպասում է հաստատման»։",
      googleEvent: "Google Calendar",
      googleAllDay: "Ամբողջ օրը",
      googleFree: "ազատ ժամ",
      googleEditTitle: "Google Calendar-ի իրադարձություն",
      googleEventName: "Անվանում",
      googleRecurringHint: "Սա կրկնվող իրադարձություն է․ կփոխվի կամ կջնջվի միայն այս օրինակը։ Ամբողջ շարքը փոխեք Google Calendar-ում։",
      googleEditHint: "Փոփոխությունը կգնա նաև Google Calendar։",
      googleSaved: "Իրադարձությունը փոխվեց նաև Google Calendar-ում։",
      googleDeleted: "Իրադարձությունը ջնջվեց նաև Google Calendar-ից։",
      googleDeleteConfirm: "Ջնջե՞լ այս իրադարձությունը Google Calendar-ից։",
      googleSave: "Պահպանել",
      googleDelete: "Ջնջել",
      googleOpen: "Բացել Google Calendar-ում",
      googleEventsTitle: "Google Calendar-ի իրադարձություններ",
      googleSyncNow: "Սինքրոնացնել Google-ի հետ",
      googleSyncedAt: "Google Calendar-ը սինքրոնացված է՝ {time}",
      googleNeverSynced: "Google Calendar-ը դեռ չի սինքրոնացվել",
      googleSyncFailed: "Google Calendar-ի հետ կապ չկա․ վերջին սխալը՝ {time}",
      googleNotConfigured: "Google Calendar-ը միացված չէ (դիմեք ադմինիստրատորին)",
      googleSynced: "Սինքրոնացված է",
      title: "Օրացույց",
      subtitle: "Գունավոր CRM օրացույց՝ օրվա մանրամասներով և արագ գործողություններով։",
      bookingCalendar: "Գրանցումների օրացույց",
      today: "Այսօր",
      previousMonth: "Նախորդ ամիս",
      nextMonth: "Հաջորդ ամիս",
      noBookingsThisDay: "Այս օրը գրանցումներ չկան",
      bookings: "Գրանցումներ",
      details: "Մանրամասներ",
      search: "Որոնում",
      filterByStatus: "Ֆիլտր ըստ կարգավիճակի",
      filterByCategory: "Ֆիլտր ըստ կատեգորիայի",
      selectedDay: "Ընտրված օր",
      refresh: "Թարմացնել",
      month: "Ամիս",
      week: "Շաբաթ",
      day: "Օր",
      more: "ևս",
      beautyCrm: "Beauty CRM",
      addBooking: "Ավելացնել գրանցում",
      add: "Ավելացնել",
      addWhat: "Ի՞նչ ավելացնել",
      addPersonalEvent: "Անձնական իրադարձություն",
      addPersonalEventHint: "Ձեր գործը կամ նշումը, հաճախորդները չեն տեսնում",
      bookingMenuTitle: "Ընտրեք գործողություն",
      bookingMenuRepeat: "Կրկնել այցը",
      bookingMenuRepeatHint: "Նոր գրանցում նույն բուժառուի և պրոցեդուրաների համար",
      bookingMenuMove: "Տեղափոխել այցը",
      bookingMenuMoveHint: "Այլ օր կամ ժամ",
      bookingMenuDelete: "Ջնջել այցը",
      bookingMenuDeleteHint: "Հեռացնել կալենդարից",
      bookingMenuDeleteFuture: "Այցը կչեղարկվի, և բուժառուն կստանա չեղարկման հաղորդագրություն։ Ջնջե՞լ։",
      bookingMenuDeletePast: "Այցը կհեռացվի կալենդարից, բայց կմնա բուժառուի քարտում։ Ջնջե՞լ։",
      bookingMenuMoveSave: "Տեղափոխել",
      bookingMenuNewDate: "Նոր օր",
      bookingMenuNewTime: "Նոր ժամ",
      bookingMenuDuration: "Տևողությունը՝ {minutes} րոպե",
      eventMenuMove: "Տեղափոխել",
      eventMenuMoveHint: "Այլ օր կամ ժամ",
      eventMenuDelete: "Ջնջել",
      eventMenuDeleteHint: "Հեռացնել կալենդարից",
      eventMenuDeleteNote: "Անձնական իրադարձությունը կջնջվի, և այդ ժամը կբացվի գրանցման համար։ Ջնջե՞լ։",
      eventMenuDeleteGoogle: "Իրադարձությունը կջնջվի նաև Google Calendar-ից։ Ջնջե՞լ։",
      eventMenuDeleteRepeating: "Կրկնվող իրադարձություն է՝ կջնջվի միայն այս օրվանը։",
      eventMenuMoveDay: "Ամբողջ օրվա իրադարձություն է՝ կտեղափոխվի միայն օրը։",
      eventMenuMoved: "Իրադարձությունը տեղափոխվեց։",
      eventMenuDeleted: "Իրադարձությունը ջնջվեց։",
      zoomTaller: "Ավելի բարձր",
      zoomShorter: "Ավելի ցածր",
      zoomWider: "Ավելի լայն",
      zoomNarrower: "Ավելի նեղ",
      zoomReset: "Սովորական չափ",
      zoomHint: "Չափը փոխելու համար՝ երկու մատով կամ Ctrl + մկնիկի անիվով",
      addClientBooking: "Հաճախորդի գրանցում",
      addClientBookingHint: "Գրանցել հաճախորդին ընթացակարգի",
      selectClient: "Ընտրել հաճախորդ",
      newClient: "Նոր հաճախորդ",
      date: "Ամսաթիվ",
      time: "Ժամ",
      service: "Ծառայություն",
      confirmed: "Հաստատված",
      pendingConfirmation: "Սպասում է հաստատման",
      searchClient: "Որոնել հաճախորդ",
      searchClientPlaceholder: "Անուն, ազգանուն կամ հեռախոս",
      noClientsFound: "Հաճախորդ չի գտնվել։ Լրացրեք տվյալները ներքևում՝ նոր հաճախորդ կստեղծվի։",
      clientFoundByPhone: "Այս հեռախոսահամարով հաճախորդն արդեն կա՝ ընտրված է ավտոմատ",
      selectedClient: "Ընտրված հաճախորդ",
      totalPrice: "Ընդամենը",
      priceWithDiscount: "Զեղչով",
      blacklistWarning: "Հաճախորդը սև ցուցակում է",
      changeClient: "Փոխել",
      newClientHint: "Նոր հաճախորդ կստեղծվի",
      visits: "այցեր",
      freeSlot: "Ազատ",
      breakTime: "Ընդմիջում",
      blockedTime: "Արգելափակված",
      dayOff: "Ոչ աշխատանքային օր",
      freeSlots: "ազատ",
      summaryTitle: "Ամփոփում ընտրված ժամանակահատվածի համար",
      summaryTotal: "Ընդամենը",
      summaryConfirmed: "Հաստատված",
      summaryPending: "Սպասում են",
      summaryCancelled: "Չեղարկված",
      summaryCompleted: "Ավարտված",
      summaryFreeSlots: "Ազատ սլոթեր",
      summaryFreeSlotsHint: "30 րոպեանոց ազատ սլոթեր՝ աշխատանքային ժամերով, առանց ընդմիջումների և արգելափակումների",
      previousPeriod: "Նախորդը",
      year: "Տարի",
      nextPeriod: "Հաջորդը",
      summaryNoShow: "Չներկայացան",
      endTime: "Ավարտ"
    },
    bookings: {
      title: "Գրանցումներ",
      subtitle: "Սպասող գրանցումներ և այս շաբաթվա գրանցումներ։ Մյուսները գտեք որոնմամբ։",
      client: "Հաճախորդ",
      phone: "Հեռախոս",
      services: "Ծառայություններ",
      date: "Ամսաթիվ",
      time: "Ժամ",
      duration: "Տևողություն",
      price: "Արժեք",
      status: "Կարգավիճակ",
      comment: "Մեկնաբանություն",
      createdAt: "Ստեղծվել է",
      confirm: "Հաստատել",
      cancel: "Չեղարկել",
      suggestAnotherTime: "Առաջարկել այլ ժամ",
      changeDateTime: "Փոխել օրը/ժամը",
      callClient: "Զանգահարել հաճախորդին",
      filterByStatus: "Կարգավիճակ",
      filterByDate: "Ամսաթիվ",
      filterByCategory: "Կատեգորիա",
      searchPlaceholder: "Որոնել անունով կամ հեռախոսով",
      allStatuses: "Բոլոր կարգավիճակները",
      allCategories: "Բոլոր կատեգորիաները",
      allDates: "Բոլոր օրերը",
      list: "Գրանցումների ցանկ",
      googleEvent: "Google Calendar event ID",
      telegramMessage: "Telegram message ID",
      attendance: "Պատասխան հիշեցմանը",
      attendanceAwaiting: "Սպասում ենք պատասխանի",
      attendanceConfirmed: "Կգա",
      attendanceDeclined: "Չի գա",
      attendanceNoResponse: "Չի պատասխանել",
      attendanceNotAsked: "Դեռ չի հարցվել",
      cancellationReason: "Չեղարկման պատճառ",
      cancelledByClient: "Չեղարկել է հաճախորդը",
      confirmedAt: "Հաստատվել է",
      cancelledAt: "Չեղարկվել է",
      bookingId: "Գրանցման ID",
      markCompleted: "Նշել կատարվածը",
      createHistory: "Ստեղծել պատմություն",
      crmDetailsTitle: "Պրոցեդուրաներ",
      crmDetailsSubtitle: "Փոխել պրոցեդուրաները (եթե հաճախորդը սխալ է ընտրել) և մեկնաբանությունը",
      markNoShow: "Չներկայացավ",
      markCameAfterAll: "Այնուամենայնիվ եկավ",
      noShowNotStarted: "Կարելի է նշել միայն այցի սկսվելուց հետո"
    },
    clients: {
      auditActionMessage: "ուղարկել է հաղորդագրություն",
      auditActionArchive: "արխիվացրել է",
      auditActionRestore: "վերականգնել է",
      title: "Հաճախորդներ",
      subtitle: "Հաճախորդների բազա՝ անունով կամ հեռախոսահամարով որոնմամբ և Excel ներմուծմամբ։",
      client: "Հաճախորդ",
      addClient: "Ավելացնել հաճախորդ",
      editClientCard: "Խմբագրել հաճախորդին",
      clientSaved: "Հաճախորդի տվյալները պահպանվել են",
      clientGroups: "Խմբեր",
      clearFilter: "Մաքրել ֆիլտրը",
      showingClients: "Ցուցադրվում է",
      clientsLabel: "հաճախորդ",
      allClients: "Բոլոր հաճախորդները",
      allClientsSubtitle: "Ամբողջ հաճախորդների բազան",
      active: "Ակտիվ",
      activeSubtitle: "Վերջերս ակտիվ կամ գրանցված",
      sleeping: "Քնած",
      sleepingSubtitle: "Կապը թարմացնելու կարիք կա",
      lost: "Կորած",
      lostSubtitle: "Երկար ժամանակ այց չի եղել",
      newClient: "Նոր",
      newSubtitle: "Նոր կամ վերջերս ստեղծված",
      withUpcomingBooking: "Առաջիկա գրանցումով",
      withUpcomingBookingSubtitle: "Ունի սպասվող այց",
      oneVisitClients: "Մեկ այցով",
      oneVisitClientsSubtitle: "Միայն մեկ այց կամ գրանցում",
      withoutBookings: "Առանց գրանցումների",
      withoutBookingsSubtitle: "Գրանցումներ դեռ չկան",
      onlineBookingClients: "Օնլայն գրանցումով",
      onlineBookingClientsSubtitle: "Ստեղծվել կամ եկել է օնլայն գրանցումից",
      debtors: "Պարտք ունեցողներ",
      debtorsSubtitle: "Այցից գումար է մնացել",
      vip: "VIP",
      vipSubtitle: "VIP նշումով հաճախորդներ",
      dataConsent: "Համաձայնություն տվյալների մշակմանը",
      marketingConsent: "Ակցիաներ և շնորհավորանքներ",
      marketingYes: "Համաձայն է",
      marketingNo: "Հրաժարվել է",
      marketingUnknown: "Չի հարցվել (ակցիաներ չեն ուղարկվում)",
      photosConsent: "Համաձայնություն «մինչև/հետո» նկարների համար",
      portfolioConsent: "Համաձայնություն պորտֆոլիոյում նկարներ հրապարակելու համար",
      consentNotGiven: "Չի տրվել",
      consentWithdrawn: "Մերժել է / հետ է վերցրել",
      consentJournal: "Համաձայնությունների մատյան",
      consentJournalEmpty: "Գրառումներ դեռ չկան",
      consentKindData: "Տվյալների մշակում",
      consentKindMarketing: "Ակցիաներ և շնորհավորանքներ",
      consentKindPhotos: "Նկարներ «մինչև/հետո»",
      consentKindPortfolio: "Նկարներ պորտֆոլիոյում",
      consentGranted: "տրված է",
      consentRevoked: "հետ է վերցված",
      consentChannelWebsite: "կայք",
      consentChannelClinic: "կլինիկայում (բժիշկ)",
      consentPolicyOld: "քաղաքականության հին խմբագրությամբ",
      photosNoConsent: "Նկարներ ավելացնելու համար նախ նշեք հաճախորդի համաձայնությունը «Խմբագրել» պատուհանում։",
      privacyRights: "Հաճախորդի իրավունքները",
      exportClientData: "Ներբեռնել հաճախորդի բոլոր տվյալները",
      anonymizeClient: "Ջնջել / անանունացնել հաճախորդին",
      anonymizeTitle: "Ջնջե՞լ հաճախորդի տվյալները",
      anonymizeText: "Կջնջվեն քարտը, նկարները, նշումները, պրոցեդուրաների պատմությունը և համաձայնությունները։ Գրանցումները կմնան վիճակագրության համար՝ առանց անվան և հեռախոսի։ Գործողությունը հնարավոր չէ չեղարկել։ Նախ ներբեռնեք տվյալները, եթե դրանք պետք են։",
      anonymizeConfirm: "Հասկանում եմ, որ դա հնարավոր չէ չեղարկել",
      anonymizeButton: "Ջնջել ընդմիշտ",
      anonymizeDone: "Հաճախորդի տվյալները ջնջված են",
      retentionDue: "Պահպանման ժամկետն անցել է՝ վերանայել",
      retentionFilter: "Պահպանման ժամկետն անցել է",
      auditTitle: "Գործողությունների մատյան",
      auditSubtitle: "Ով, երբ և ինչ է դիտել, փոխել կամ ջնջել հաճախորդների տվյալներում։",
      auditEmpty: "Գրառումներ չկան",
      auditWhen: "Երբ",
      auditWho: "Ով",
      auditWhat: "Ինչ",
      auditClient: "Հաճախորդ",
      auditDetails: "Մանրամասներ",
      auditActionView: "դիտել է",
      auditActionList: "բացել է ցուցակը",
      auditActionCreate: "ավելացրել է",
      auditActionUpdate: "փոխել է",
      auditActionDelete: "ջնջել է",
      auditActionExport: "ներբեռնել է",
      auditActionAnonymize: "անանունացրել է",
      auditActionConsent: "փոխել է համաձայնությունը",
      auditActionImport: "ներմուծել է",
      auditTargetClient: "քարտ",
      auditTargetClients: "հաճախորդներ",
      auditTargetPhoto: "նկար",
      auditTargetNote: "նշում",
      auditTargetProcedure: "պրոցեդուրա",
      auditTargetBooking: "գրանցում",
      auditTargetPortfolio: "պորտֆոլիո",
      auditTargetCalendar: "օրացույց",
      auditTargetAudit: "մատյան",
      auditDeletedClient: "ջնջված հաճախորդ",
      consentPolicyVersion: "քաղաքականության տարբերակ",
      discountPercent: "Զեղչ, %",
      discountManual: "քարտից",
      discountVip: "VIP",
      discountBirthday: "ծննդյան",
      byRule: "ըստ կանոնի",
      flagAuto: "Ավտոմատ (ըստ կանոնների)",
      flagOn: "Այո",
      flagOff: "Ոչ",
      noDiscount: "Զեղչ չկա",
      discountHint: "Կիրառվում է ամենամեծ զեղչը․ զեղչերը չեն գումարվում։",
      blacklist: "Սև ցուցակ",
      blacklistSubtitle: "Սահմանափակված հաճախորդներ",
      inactive: "Ոչ ակտիվ",
      fullName: "Անուն Ազգանուն",
      middleName: "Հայրանուն",
      firstName: "Անուն",
      lastName: "Ազգանուն",
      phone: "Հեռախոս",
      email: "Էլ․ փոստ",
      comment: "Մեկնաբանություն",
      balance: "Բալանս",
      debt: "Պարտք",
      paid: "Վճարել է",
      totalDebt: "Ընդհանուր պարտք",
      debtSettled: "Պարտքը վճարված է",
      debtSettleConfirm: "Նշե՞լ, որ այս այցի պարտքն ամբողջությամբ վճարված է։",
      debtHint: "Գրեք գինը և վճարածը, պարտքն ինքը կհաշվվի։ Կարող եք նաև ձեռքով գրել։",
      oldBalance: "Բալանս (Excel-ից)",
      visitNotInHistory: "Կատարված այց, վճարումը դեռ նշված չէ",
      visitAddPayment: "Նշել վճարումը",
      discount: "Զեղչ",
      birthDate: "Ծննդյան օր",
      address: "Հասցե",
      status: "Կարգավիճակ",
      nonVip: "Ոչ VIP",
      notBlacklisted: "Սև ցուցակում չէ",
      noDebt: "Առանց պարտքի",
      sortBy: "Դասավորել",
      sortCreatedAt: "Ըստ ստեղծման",
      sortName: "Ըստ անվան",
      sortLastVisitDate: "Ըստ վերջին այցի",
      sortBalance: "Ըստ պարտքի",
      notes: "Նշումներ",
      lastVisitDate: "Վերջին այց",
      visitsCount: "Այցերի քանակ",
      source: "Աղբյուր",
      createdAt: "Ստեղծվել է",
      updatedAt: "Թարմացվել է",
      searchPlaceholder: "Որոնել անունով կամ հեռախոսահամարով",
      importFromExcel: "Ներմուծել Excel-ից",
      exportExcel: "Արտահանել Excel",
      exportAccess: "Արտահանել Access",
      download: "Ներբեռնել",
      chooseFile: "Ընտրել ֆայլ",
      preview: "Նախադիտում",
      confirmImport: "Հաստատել ներմուծումը",
      clearClients: "Մաքրել հաճախորդներին",
      selectAll: "Ընտրել բոլորը",
      deselectAll: "Հանել ընտրությունը",
      deleteSelected: "Ջնջել ընտրվածները",
      selectedClients: "Ընտրված հաճախորդներ",
      confirmDelete: "Հաստատել ջնջումը",
      cancelDelete: "Չեղարկել",
      yesDelete: "Այո, ջնջել",
      noClientsSelected: "Հաճախորդներ ընտրված չեն",
      deleteConfirmationText: "Դուք վստահ եք, որ ցանկանում եք ջնջել ընտրված հաճախորդներին։ Այս գործողությունը հնարավոր չէ հետարկել։",
      deleteSuccess: "Հաճախորդները հաջողությամբ ջնջվել են",
      deleteError: "Չհաջողվեց ջնջել հաճախորդներին",
      clientProfile: "Հաճախորդի քարտ",
      backToClients: "Վերադառնալ հաճախորդներին",
      overview: "Ընդհանուր",
      history: "Պատմություն",
      visits: "Այցեր",
      procedures: "Ծառայություններ",
      preparations: "Պրեպարատներ",
      bookings: "Գրանցումներ",
      addVisit: "Ավելացնել այց",
      addProcedure: "Ավելացնել ծառայություն",
      editProcedure: "Խմբագրել ծառայությունը",
      procedureFromHistory: "պատմությունից",
      addBooking: "Ավելացնել գրանցում",
      addNote: "Ավելացնել նշում",
      addPreparation: "Ավելացնել պրեպարատ",
      preparation: "Պրեպարատ",
      amount: "Քանակ",
      unit: "Չափման միավոր",
      area: "Գոտի",
      price: "Գին",
      date: "Ամսաթիվ",
      doctorNotes: "Բժշկի նշումներ",
      procedureSaved: "Ծառայությունը պահպանվել է",
      procedureDeleted: "Ծառայությունը ջնջվել է",
      recordsPerPage: "Տողեր էջում",
      page: "Էջ",
      previous: "Նախորդ",
      next: "Հաջորդ",
      emptyTab: "Այս բաժինը դեռ տվյալներ չունի",
      editClient: "Խմբագրել",
      added: "Ավելացվել է",
      updated: "Թարմացվել է",
      skipped: "Բաց է թողնվել",
      errors: "Սխալներ",
      phoneRequired: "Հեռախոսահամարը պարտադիր է",
      invalidPhone: "Սխալ հեռախոսահամար",
      duplicateClient: "Կրկնվող հաճախորդ",
      validationStatus: "Վավերացում",
      duplicateStatus: "Կրկնվող",
      detectedColumns: "Գտնված սյունակներ",
      mappedFields: "Դաշտերի համապատասխանեցում",
      firstTwentyRows: "Առաջին 20 տողերը",
      duplicateBehavior: "Կրկնվողների մշակում",
      updateExisting: "Թարմացնել գոյություն ունեցողը",
      skipDuplicates: "Բաց թողնել կրկնվողները",
      totalRows: "Ընդամենը տողեր",
      validRows: "Վավեր տողեր",
      errorRows: "Սխալներով տողեր",
      duplicateRows: "Կրկնվող տողեր",
      importSummary: "Ներմուծման ամփոփում",
      noClients: "Հաճախորդներ դեռ չկան",
      photos: "Լուսանկարներ",
      uploadPhoto: "Վերբեռնել լուսանկար",
      before: "Մինչև",
      after: "Հետո",
      document: "Փաստաթուղթ",
      other: "Այլ",
      deletePhoto: "Ջնջել լուսանկարը",
      invalidFileType: "Սխալ ֆայլի տեսակ",
      fileTooLarge: "Ֆայլը չափազանց մեծ է",
      photoSaved: "Լուսանկարը պահպանվել է",
      photoUploaded: "Լուսանկարը վերբեռնվել է",
      photoDeleted: "Լուսանկարը ջնջվել է",
      somethingWentWrong: "Սխալ տեղի ունեցավ",
      validPhotoRequired: "Խնդրում ենք ընտրել ճիշտ ֆայլ",
      noPhotos: "Լուսանկարներ դեռ չկան",
      dropPhoto: "Քաշեք լուսանկարն այստեղ կամ ընտրեք ֆայլ",
      savePhoto: "Պահպանել լուսանկարը",
      fileHelp: "Աջակցվում են միայն .xlsx և .csv ֆայլերը մինչև 5MB։",
      selectedCountLabel: "Ընտրված է {count} հաճախորդ",
      exportSectionTitle: "Արտահանում / հաշվետվություններ",
      exportSectionSubtitle: "Excel աշխատանքային գիրք և Access-ի համար հարմար CSV ZIP ընթացիկ CRM տվյալներից։",
      crmNotesTitle: "CRM նշումներ",
      crmNotesSubtitle: "Ամսաթիվ, հեղինակ, խմբագրում, ջնջում և կարևորության նշում։",
      importantFlag: "Կարևոր",
      pinNote: "Ամրացնել նշումը",
      noServicesFound: "Ծառայություններ չկան",
      selectService: "Ընտրեք ծառայություն"
    },
    services: {
      title: "Ծառայություններ",
      subtitle: "Կառավարեք անվանումները, նկարագրությունները, կատեգորիաները, արժեքը, տևողությունը և ակտիվությունը։",
      addService: "Ավելացնել ծառայություն",
      editService: "Խմբագրել ծառայությունը",
      deleteService: "Ջնջել ծառայությունը",
      category: "Կատեգորիա",
      name: "Անվանում",
      description: "Նկարագրություն",
      duration: "Տևողություն",
      price: "Արժեք",
      active: "Ակտիվ",
      save: "Պահպանել ծառայությունը",
      priceAmd: "Արժեք AMD",
      durationMinutes: "Տևողություն րոպեներով",
      cancelEdit: "Չեղարկել",
      nameHint: "Բավական է գրել մեկ լեզվով, մյուսները կլրացվեն նույնով։",
      categoriesTitle: "Կատեգորիաներ",
      categoriesHint: "Ավելացրեք, խմբագրեք, ջնջեք կամ փոխեք հերթականությունը, հետո սեղմեք «Պահպանել կատեգորիաները»։",
      addCategory: "Ավելացնել կատեգորիա",
      newCategory: "Նոր կատեգորիա",
      saveCategories: "Պահպանել կատեգորիաները",
      moveUp: "Վեր",
      moveDown: "Վար",
      servicesInCategory: "ընթացակարգ",
      search: "Որոնել ծառայություն",
      allCategories: "Բոլոր կատեգորիաները",
      moveBeforeDelete: "Այս կատեգորիայում {count} ընթացակարգ կա։ Ջնջելուց առաջ ընտրեք, թե որ կատեգորիա տեղափոխել դրանք։",
      moveTo: "Տեղափոխել՝",
      deleteCategory: "Ջնջել կատեգորիան",
      doneEditing: "Պատրաստ է"
    },
    schedule: {
      title: "Գրաֆիկ",
      subtitle: "Կառավարեք աշխատանքային օրերը, ժամերը, ընդմիջումները և փակ ժամերը։",
      workingDays: "Աշխատանքային օրեր",
      workingHours: "Աշխատանքային ժամեր",
      breaks: "Ընդմիջումներ",
      blockedTime: "Փակ ժամ",
      dayOff: "Հանգստյան օր",
      addBlockedTime: "Ավելացնել փակ ժամ",
      start: "Սկիզբ",
      end: "Ավարտ",
      reason: "Պատճառ",
      saveWorkingHours: "Պահպանել աշխատանքային ժամերը",
      noBreaks: "ընդմիջում չկա"
    },
    portfolio: {
      filtersTitle: "Ֆիլտրեր",
      searchCaption: "Որոնել նկարագրությամբ",
      category: "Կատեգորիա",
      procedure: "Պրոցեդուրա",
      photoDate: "Ամսաթիվ",
      noCategory: "Առանց կատեգորիայի",
      notChosen: "Ընտրված չէ",
      allCategories: "Բոլոր կատեգորիաները",
      allProcedures: "Բոլոր պրոցեդուրաները",
      visibility: "Կայքում",
      visibilityActive: "Երևում են կայքում",
      visibilityHidden: "Թաքցված են",
      dateFrom: "Սկսած",
      dateTo: "Մինչև",
      needsAttention: "Միայն ուշադրություն պահանջողները",
      resetFilters: "Մաքրել ֆիլտրերը",
      showingCount: "Ցուցադրված է {shown}-ը {total}-ից",
      emptyFiltered: "Այս ֆիլտրերով նկարներ չկան։",
      bulkTitle: "Ավելացնել մի քանի նկար միանգամից",
      bulkHint: "Նախ նշեք, թե ով է նկարներում և որ պրոցեդուրան, ապա ընտրեք կամ քաշեք նկարներն այստեղ։ Նկարագրությունը կլրացվի պրոցեդուրայի կամ կատեգորիայի անունով․ այն կարող եք փոխել։",
      bulkChooseFiles: "Ընտրել նկարներ",
      bulkDrop: "կամ քաշեք նկարներն այստեղ",
      bulkUploading: "Վերբեռնվում է՝ {done}/{total}…",
      bulkDone: "Ավելացվեց {count} նկար",
      bulkFailed: "Չհաջողվեց վերբեռնել՝ {names}",
      bulkSubjectRequired: "Նախ նշեք, թե ով է նկարներում",
      showOnSiteNow: "Միանգամից ցույց տալ կայքում",
      selectPhoto: "Ընտրել նկարը",
      selectAllShown: "Ընտրել ցուցադրվածները",
      clearSelection: "Չեղարկել ընտրությունը",
      selectedCount: "Ընտրված է՝ {count}",
      bulkShow: "Ցույց տալ կայքում",
      bulkHide: "Թաքցնել կայքից",
      bulkSetCategory: "Նշանակել կատեգորիա",
      bulkDelete: "Ջնջել ընտրվածները",
      confirmDelete: "Ջնջե՞լ այս նկարը պորտֆոլիոյից։",
      confirmBulkDelete: "Ջնջե՞լ ընտրված {count} նկարը պորտֆոլիոյից։",
      moveUp: "Տեղափոխել առաջ",
      moveDown: "Տեղափոխել հետ",
      moveFirst: "Դնել առաջինը",
      moveLast: "Դնել վերջինը",
      dragHint: "Հերթականությունը փոխելու համար քաշեք քարտը կամ օգտագործեք սլաքները։",
      quickEdit: "Արագ խմբագրում",
      showOnSite: "Ցույց տալ",
      hideOnSite: "Թաքցնել",
      fullEdit: "Լրիվ խմբագրում",
      cancelEdit: "Չեղարկել խմբագրումը",
      title: "Պորտֆոլիո",
      subtitle: "Կառավարեք նկարները, եռալեզու նկարագրությունները, հերթականությունը և տեսանելիությունը։",
      addPhoto: "Ավելացնել նկար",
      editCaption: "Խմբագրել նկարագրությունը",
      deletePhoto: "Ջնջել նկարը",
      changeOrder: "Փոխել հերթականությունը",
      active: "Ակտիվ",
      imageUrl: "Նկարի URL",
      caption: "Նկարագրություն",
      subject: "Ով է նկարում",
      subjectChoose: "Ընտրեք…",
      subjectNoClient: "Հաճախորդ չկա (ինտերիեր, սարքավորում, բժիշկ)",
      subjectHint: "Հաճախորդի նկարը կարելի է ավելացնել միայն նրա առանձին համաձայնությամբ (նշվում է հաճախորդի քարտում)։ Ցուցակում միայն համաձայնություն տված հաճախորդներն են։",
      subjectMissing: "Նշեք, թե ով է նկարում",
      subjectHidden: "Թաքցված է կայքում՝ հաճախորդը հետ է վերցրել համաձայնությունը",
      savePhoto: "Պահպանել նկարը",
      editPhoto: "Խմբագրել նկարը"
    },
    settings: {
      checkOnMap: "Ստուգել Google Maps-ում",
      addressMapHint: "Կայքում հասցեն սեղմելիս բացվում է Google Maps-ը (հեռախոսում՝ Maps հավելվածը)։ Ստուգեք, որ քարտեզը ճիշտ տեղն է ցույց տալիս։ Հաղորդագրություններում քարտեզի հղման համար օգտագործեք {{mapsLink}}։",
      title: "Կարգավորումներ",
      subtitle: "Կլինիկայի կոնտակտները և միացված ծառայությունները։",
      address: "Հասցե",
      phone: "Հեռախոս",
      instagram: "Instagram URL",
      telegramChatId: "Telegram Chat ID",
      googleCalendarId: "Google Calendar ID",
      googleCalendarEnabled: "Google Calendar-ը միացված է",
      bookingHorizonDays: "Գրանցման օրերի քանակ",
      minBookingLeadMinutes: "Գրանցման նվազագույն ժամկետը (րոպե)",
      saveSettings: "Պահպանել կարգավորումները",
      doctorAbout: "Բժշկի մասին տեքստ",
      retentionYears: "Առանց այցերի հաճախորդների տվյալների պահպանման ժամկետը (տարի)",
      retentionHint: "Ավելի երկար առանց այցերի հաճախորդները նշվում են վերանայման համար (ֆիլտր «Պահպանման ժամկետն անցել է» ցուցակում)։ Ոչինչ ինքնաշխատ չի ջնջվում։",
      privacySection: "Անձնական տվյալներ",
      backupsEncrypted: "Պահուստային պատճենները գաղտնագրված են (BACKUP_ENCRYPTION_KEY)։",
      backupsNotEncrypted: "Ուշադրություն՝ BACKUP_ENCRYPTION_KEY-ը նշված չէ, պահուստային պատճենները ՉԵՆ գաղտնագրվում։ Ավելացրեք այն .env.local-ում։",
      clinicSection: "Կլինիկա",
      clinicSectionHint: "Անունը, հասցեն և հղումները երևում են կայքում, հաղորդագրություններում, Telegram-բոտերում և գաղտնիության քաղաքականությունում։",
      clinicName: "Կլինիկայի անունը",
      doctorName: "Բժշկի անունը",
      specialization: "Մասնագիտացում",
      facebook: "Facebook URL",
      clientRulesTitle: "Հաճախորդներ՝ խմբեր, VIP, սև ցուցակ, զեղչեր",
      clientRulesHint: "Խմբերը հաշվարկվում են ավտոմատ՝ ըստ այցերի։ Բժշկի ձեռքով նշածը միշտ գերակա է։",
      newClientDays: "«Նոր» — ստեղծվել է վերջին (օր)",
      activeDays: "«Ակտիվ» — այց վերջին (օր)",
      lostDays: "«Կորած» — այց չի եղել ավելի քան (օր)",
      vipAuto: "VIP՝ ավտոմատ ըստ կանոնի",
      vipMinVisits: "VIP՝ այցերից սկսած",
      vipMinSpent: "VIP՝ ծախսից սկսած, ֏",
      vipDiscountPercent: "VIP զեղչ, %",
      blacklistAuto: "Սև ցուցակ՝ ավտոմատ ըստ կանոնի",
      blacklistNoShows: "Սև ցուցակ՝ «չներկայացավ» դեպքերից սկսած",
      birthdayTitle: "Ծննդյան օր",
      birthdayDiscountPercent: "Ծննդյան զեղչ, %",
      birthdayDiscountDays: "Ծննդյան զեղչը գործում է (օր)",
      zeroDisables: "0՝ չօգտագործել",
      integrationWarning: "Եթե ծառայությունը միացված չէ, այն աշխատում է դեմո ռեժիմով․ ոչինչ չի ուղարկվում։"
    },
    sms: {
      typeGroupMessage: "Խմբային հաղորդագրություն",
      typeScheduleChange: "Գրանցումը չեղարկվել է (փոխված ժամեր)",
      typeSmsAutoReply: "Ավտոպատասխան SMS-ին (գրանցման հղում)",
      title: "SMS կառավարում",
      subtitle: "Պլանավորված, ուղարկված SMS-ներ, ձևանմուշներ և ձեռքով ուղարկում։",
      tabScheduled: "Պլանավորված SMS",
      tabArchive: "Ուղարկված SMS",
      tabTemplates: "Ձևանմուշներ",
      tabManual: "Ձեռքով ուղարկել",
      tabSettings: "Կարգավորումներ",
      provider: "Փրովայդեր",
      autoSend: "Ավտոմատ ուղարկում",
      statusMock: "Դեմո ռեժիմ (միայն գրանցվում է)",
      statusDemo: "Դեմո ռեժիմ",
      demoModeNote:
        "Դեմո ռեժիմ․ իրական SMS փրովայդերը միացված չէ, հաճախորդներին ոչինչ չի ուղարկվում։ Հաղորդագրությունները պահվում են հերթում։",
      demoNotSent: "Դեմո ռեժիմ․ հաղորդագրությունը չի ուղարկվել և մնում է հերթում։",
      statusReal: "Իրական փրովայդեր",
      autoSendOn: "Միացված",
      autoSendOff: "Անջատված",
      safetyMockNote: "SMS-երը միացված չեն․ հաղորդագրությունները միայն գրանցվում են, իրականում չեն ուղարկվում։",
      safetyRealOffNote:
        "Ավտոմատ ուղարկումն անջատված է․ SMS-երը ստեղծվում են հերթում, բայց չեն ուղարկվում։",
      client: "Հաճախորդ",
      phone: "Հեռախոս",
      type: "Տեսակ",
      message: "Հաղորդագրություն",
      scheduledAt: "Պլանավորված է",
      status: "Կարգավիճակ",
      sentAt: "Ուղարկվել է",
      providerColumn: "Փրովայդեր",
      error: "Սխալ",
      createdAt: "Ստեղծվել է",
      actions: "Գործողություններ",
      attempts: "Փորձեր",
      statusScheduled: "Պլանավորված",
      statusSent: "Ուղարկված",
      statusFailed: "Չհաջողվեց",
      statusCancelled: "Չեղարկված",
      statusSkipped: "Բաց թողնված",
      typeConfirmation: "Հաստատում",
      typeReminder: "Հիշեցում",
      typeCancelled: "Չեղարկում",
      typeRescheduled: "Ժամի փոփոխում",
      typeBirthday: "Ծննդյան օր",
      typeLoyalty: "Լոյալություն / առաջարկ",
      typeCustom: "Այլ",
      typeTelegramStartHelp: "Telegram՝ առանց հղման",
      templatesHint: "Յուրաքանչյուր հաղորդագրություն ունի երեք լեզու․ հաճախորդը ստանում է այն լեզվով, որով գրանցվել է կայքում։ Անջատված տեքստի փոխարեն ուղարկվում է հայերենը։",
      resetTemplate: "Վերականգնել սկզբնական տեքստը",
      smsLength: "SMS-ի երկարությունը",
      smsParts: "SMS մասեր",
      templateLanguageHy: "Հայերեն",
      templateLanguageRu: "Ռուսերեն",
      templateLanguageEn: "Անգլերեն",
      typePending: "Հայտը ստացվել է",
      typeRescheduleOffer: "Այլ ժամի առաջարկ",
      typeReplyHint: "Պատասխանի հուշում (SMS)",
      typeAttendanceConfirmed: "Պատասխան՝ «Կգամ»",
      typeAttendanceAskReason: "Պատասխան՝ «Չեմ գա»",
      typeAttendanceReasonThanks: "Շնորհակալություն պատճառի համար",
      typeTelegramLinked: "Telegram-ը միացված է",
      typeMarketingStopped: "Հրաժարում ակցիաներից",
      cancelSms: "Չեղարկել SMS-ը",
      resend: "Նորից ուղարկել",
      sendNow: "Ուղարկել հիմա",
      generateReminders: "Ստուգել և ուղարկել հիմա",
      remindersGenerated: "Ստուգումն ավարտվեց",
      saved: "Պահպանված է",
      manualSubtitle: "Ընտրեք հաճախորդներ և ուղարկեք birthday/loyalty/custom SMS։",
      filterLabel: "Ֆիլտր",
      filterAll: "Բոլոր հաճախորդները",
      filterVip: "VIP հաճախորդներ",
      filterActive: "Ակտիվ հաճախորդներ",
      filterSleeping: "Քնած հաճախորդներ",
      filterNew: "Նոր",
      filterLost: "Կորած",
      filterUpcoming: "Առաջիկա գրանցումով",
      filterBirthdayWeek: "Ծնունդ այս շաբաթ",
      filterBirthdayMonth: "Ծնունդ այս ամիս",
      chooseType: "Ընտրեք տեսակը",
      chooseTemplate: "Ընտրեք ձևանմուշ",
      customMessage: "Հատուկ տեքստ",
      customMessageHint: "Օգտագործեք {{clientName}}, {{discount}} փոփոխականները։",
      discount: "Զեղչ",
      preview: "Նախադիտում",
      previewEmpty: "Ընտրեք հաճախորդ և ձևանմուշ նախադիտման համար։",
      send: "Ուղարկել",
      selectedCount: "Ընտրված է",
      selectClientsHint: "Ընտրեք առնվազն մեկ հաճախորդ։",
      confirmTitle: "Հաստատեք ուղարկումը",
      confirmText:
        "Դուք պատրաստվում եք SMS ուղարկել ընտրված հաճախորդներին։ Շարունակե՞լ։",
      recipients: "Ստացողներ",
      resultDispatched: "Ուղարկված",
      resultScheduled: "Հերթում",
      resultSkipped: "Բաց թողնված",
      resultDuplicates: "Կրկնվող",
      resultTotal: "Ընդամենը",
      noRecipients: "Հաճախորդներ ընտրված չեն",
      availableVariables: "Հասանելի փոփոխականներ",
      autoSendEnabled: "Ավտոմատ ուղարկում (իրական փրովայդեր)",
      autoSendEnabledHint: "Անվտանգության համար իրական SMS-երը կուղարկվեն միայն այն ժամանակ, երբ SMS ծառայությունը միացված լինի սերվերում։",
      reminderEnabled: "Հիշեցումների ստեղծում",
      reminderOffsets: "Երբ ուղարկել հիշեցումը",
      offsetSameDay: "Նույն օրը",
      offset1: "1 օր առաջ",
      offset2: "2 օր առաջ",
      offset3: "3 օր առաջ",
      reminderTime: "Ժամը",
      quietHours: "Լուռ ժամեր",
      quietHoursHint: "Այս ժամերին հաճախորդներին հաղորդագրություններ չեն ուղարկվում․ դրանք կուղարկվեն լուռ ժամերի ավարտին։ Բացառություն են միայն հաճախորդի հաղորդագրություններին տրվող պատասխանները։",
      quietFrom: "Սկսած",
      quietTo: "մինչև",
      reminderTimeInQuiet: "Հիշեցման ժամը չպետք է ընկնի լուռ ժամերի մեջ։",
      birthdayAutoEnabled: "Ծննդյան ավտոմատ շնորհավորանք",
      birthdayAutoHint: "Ծննդյան օրը առավոտյան հաճախորդը ստանում է շնորհավորանք և զեղչ (տոկոսը և ժամկետը՝ Կարգավորումներ → Հաճախորդներ)։ Բժիշկը ստանում է ցուցակը Telegram-ում։",
      noScheduled: "Պլանավորված SMS չկա",
      noLogs: "Ուղարկված SMS-եր դեռ չկան",
      refresh: "Թարմացնել",
      sendNowDisabledNote:
        "Ավտոմատ ուղարկումն անջատված է․ հաղորդագրությունը մնում է հերթում։",
      selectAll: "Ընտրել բոլորը",
      deselectAll: "Հանել ընտրությունը",
      sendDisabledReal:
        "Իրական փրովայդեր՝ ավտոմատ ուղարկումն անջատված է, SMS-երը կմնան հերթում։",
      senderPhone: "Ուղարկողի համար",
      notConfigured: "կարգավորված չէ"
    },
    channels: {
      title: "Կապի ալիք",
      hint: "Որտեղ է հաճախորդը նախընտրում ստանալ հիշեցումները",
      column: "Ալիք",
      filterAll: "Բոլոր ալիքները",
      saved: "Ալիքը պահպանված է",
      statusTitle: "Հաղորդագրությունների ալիքներ",
      notConnected: "Միացված չէ՝ դեմո ռեժիմ (միայն գրանցվում է մատյանում)",
      connected: "Միացված է",
      demoExplanation: "Հաղորդագրությունները դրվում են հաճախորդի ընտրած ալիքի հերթում։ Քանի դեռ ալիքը միացված չէ, ոչինչ իրականում չի ուղարկվում։"
    },
    rating: {
      title: "Ակտիվության վարկանիշ",
      subtitle: "Լավագույն հաճախորդները՝ ըստ այցերի քանակի և ընդհանուր գումարի",
      rank: "Տեղ",
      client: "Հաճախորդ",
      visits: "Այցեր",
      spent: "Գումար",
      lastVisit: "Վերջին այց",
      activeBadge: "Ակտիվ",
      activeHint: "Այց՝ վերջին 180 օրվա ընթացքում, կամ կա առաջիկա գրանցում",
      topHint: "Տեղը ակտիվության վարկանիշում",
      empty: "Դեռ ավարտված այցեր չկան",
      allClients: "Բոլոր հաճախորդները",
      sortVisits: "Ըստ այցերի քանակի",
      sortSpent: "Ըստ գումարի",
      segment: "Խումբ",
      segmentSleeping: "Քնած",
      segmentLost: "Կորած",
      segmentNew: "Նոր"
    },
    status: {
      pending: "Սպասում է",
      confirmed: "Հաստատված",
      cancelled: "Չեղարկված",
      reschedule_requested: "Այլ ժամ է առաջարկվել",
      completed: "Ավարտված",
      no_show: "Չներկայացավ"
    },
    categories: {
      all: "Բոլորը",
      consultation: "Խորհրդատվություն",
      fillers: "Ֆիլերներ",
      lips: "Շուրթեր",
      botox: "Բոտուլինոթերապիա",
      biorevitalization: "Բիոռևիտալիզացիա",
      collagen: "Կոլագենոթերապիա",
      ultraformer: "UltraFormer",
      mesotherapy: "Մեզոթերապիա",
      skincare: "Մաշկի խնամք"
    },
    weekdays: ["Կիր", "Երկ", "Երք", "Չոր", "Հնգ", "Ուրբ", "Շաբ"],
    login: {
      passwordLabel: "Գաղտնաբառ",
      submit: "Մուտք",
      hint: "Մուտքագրեք ադմինիստրատորի գաղտնաբառը։",
      invalidPassword: "Սխալ գաղտնաբառ",
      tooManyAttempts: "Չափազանց շատ փորձեր։ Խնդրում ենք կրկին փորձել 15 րոպեից։",
      demoHint: "Դեմո ռեժիմ՝ գաղտնաբառը"
    },
    groupMessage: {
      open: "Ուղարկել հաղորդագրություն",
      title: "Հաղորդագրություն ընտրված հաճախորդներին",
      recipients: "Ստացողներ՝ {count}",
      byChannel: "Ավտոմատ կուղարկվի SMS-ով կամ Telegram-ով՝ SMS {sms}, Telegram {telegram}։ WhatsApp ընտրած {whatsapp} հաճախորդները կստանան SMS (WhatsApp-ով կարող եք գրել ձեռքով՝ «Ձեռքով WhatsApp-ով»)։ Եթե հաճախորդը չի բացել Telegram-բոտը, կուղարկվի SMS։",
      purpose: "Հաղորդագրության տեսակը",
      purposeOffer: "Ակցիա կամ նորություն (միայն համաձայնություն տվածներին)",
      purposeInfo: "Կարևոր տեղեկություն (բոլորին, օր․՝ կլինիկան փակ է)",
      noConsentCount: "{count} հաճախորդ ակցիաներ ստանալու համաձայնություն չի տվել և հաղորդագրությունը չի ստանա",
      text: "Տեքստ",
      textHint: "{{clientName}}-ը կփոխարինվի հաճախորդի անունով։",
      send: "Ուղարկել",
      sending: "Ուղարկվում է՝ {done}/{total}…",
      confirm: "Ուղարկե՞լ հաղորդագրությունը {count} հաճախորդին։",
      resultTitle: "Արդյունք",
      resultSummary: "Ուղարկված՝ {sent}, հերթում՝ {queued}, չուղարկված՝ {notSent}",
      columnClient: "Հաճախորդ",
      columnChannel: "Ընտրված ալիք",
      columnResult: "Արդյունք",
      status_sent: "Ուղարկված է",
      status_sent_sms_fallback: "Ուղարկված է SMS-ով (ալիքը հասանելի չէր)",
      status_queued: "Հերթում է՝ կուղարկվի {time}",
      status_queuedOff: "Հերթում է (ավտոուղարկումն անջատված է)",
      status_retrying: "Չհաջողվեց, կփորձենք կրկին",
      status_failed: "Չհաջողվեց",
      status_skipped_no_consent: "Բաց է թողնված՝ ակցիաների համաձայնություն չկա",
      status_skipped_invalid_phone: "Բաց է թողնված՝ սխալ հեռախոսահամար",
      status_skipped_archived: "Բաց է թողնված՝ արխիվում է",
      status_not_found: "Հաճախորդը չի գտնվել",
      selectAllFiltered: "Ընտրել բոլոր գտնվածները ({count})"
    },
    dayPlan: {
      noteAdd: "Անձնական նշում",
      noteTitleNew: "Նոր անձնական նշում",
      noteTitleEdit: "Անձնական նշում",
      noteHint: "Տեսնում եք միայն Դուք։ Նշված ժամը փակվում է գրանցման համար (ամբողջ օրվա նշումը ոչինչ չի փակում)։",
      noteText: "Նշում",
      noteWholeDay: "Ամբողջ օրվա համար",
      noteFrom: "Սկիզբ",
      noteTo: "Ավարտ",
      noteDelete: "Ջնջել նշումը",
      noteDeleteConfirm: "Ջնջե՞լ այս նշումը։",
      noteSaved: "Նշումը պահպանված է",
      noteDeleted: "Նշումը ջնջված է",
      dayHoursOpen: "Օրվա ժամերը",
      dayHoursTitle: "Օրվա աշխատանքային ժամերը",
      dayHoursHint: "Փոփոխությունը վերաբերում է միայն այս օրվան։ Շաբաթական գրաֆիկը փոխվում է «Գրաֆիկ» բաժնում։",
      weeklyHours: "Ըստ շաբաթական գրաֆիկի՝ {hours}",
      weeklyOff: "հանգստյան օր",
      modeWorking: "Աշխատանքային օր (այլ ժամեր)",
      modeOff: "Հանգստյան օր",
      specialHours: "Հատուկ գրաֆիկ",
      workStart: "Սկիզբ",
      workEnd: "Ավարտ",
      breaks: "Ընդմիջումներ",
      addBreak: "Ավելացնել ընդմիջում",
      removeBreak: "Հեռացնել ընդմիջումը",
      reason: "Պատճառ (տեսնում եք միայն Դուք)",
      resetWeekly: "Վերադարձնել շաբաթական գրաֆիկը",
      save: "Պահպանել",
      saved: "Օրվա ժամերը պահպանված են",
      changedBadge: "Փոխված ժամեր",
      offBadge: "Հանգստյան օր",
      affectedTitle: "Կան գրանցումներ, որոնք չեն տեղավորվում նոր ժամերում",
      affectedHint: "Հետևյալ գրանցումները ({count}) չեն տեղավորվում նոր ժամերում։ Հաստատելուց հետո դրանք կչեղարկվեն։",
      notifyClients: "Ծանուցել հաճախորդներին և ուղարկել գրանցման հղում (իրենց ալիքով, հարկ եղած դեպքում՝ SMS-ով)",
      confirmMove: "Հաստատել և չեղարկել գրանցումները",
      back: "Հետ",
      resultTitle: "Պահպանված է",
      resultMoved: "Չեղարկված գրանցումներ՝ {count}",
      noBookingLink: "Հաղորդագրություններում գրանցման հղում չկա, քանի որ կայքի հասցեն (PUBLIC_SITE_URL) նշված չէ։ Հաճախորդները կտեսնեն միայն կլինիկայի հեռախոսը։",
      status_not_notified: "Չեղարկված է, հաղորդագրություն չի ուղարկվել",
      status_not_cancelled: "Չհաջողվեց չեղարկել",
      columnVisit: "Այց"
    },
    clientsBulk: {
      tabAll: "Բոլորը",
      tabOnline: "Գրանցվել են կայքում",
      tabDoctor: "Ավելացրել է բժիշկը",
      tabArchive: "Արխիվ",
      tabsLabel: "Հաճախորդների աղբյուրը",
      originOnline: "Կայք",
      originDoctor: "Բժիշկ",
      archiveHint: "Արխիվում գտնվող հաճախորդները թաքցված են ցուցակներից և չեն ստանում ակցիաներ ու խմբային հաղորդագրություններ։ Կարող եք վերականգնել նրանց։ Նոր գրանցումը հաճախորդին ավտոմատ վերադարձնում է ցուցակ։",
      archivedAt: "Արխիվացվել է՝ {date}",
      remove: "Արխիվացնել",
      confirmRemove: "Տեղափոխե՞լ {count} հաճախորդին արխիվ։ Տվյալները չեն ջնջվի, կարող եք վերականգնել «Արխիվ» բաժնից։",
      removed: "Տեղափոխվեց արխիվ՝ {count}",
      restore: "Վերականգնել",
      restored: "Վերականգնվեց՝ {count}",
      blacklistAdd: "Ավելացնել սև ցուցակում",
      blacklistRemove: "Հանել սև ցուցակից",
      confirmBlacklist: "Ավելացնե՞լ {count} հաճախորդին սև ցուցակում։",
      blacklisted: "Ավելացվեց սև ցուցակում՝ {count}",
      unblacklisted: "Հանվեց սև ցուցակից՝ {count}",
      removeInactive: "Արխիվացնել ոչ ակտիվներին",
      confirmRemoveInactive: "Տեղափոխե՞լ արխիվ {count} ոչ ակտիվ հաճախորդին (այց չի եղել {days} օրից ավելի և առաջիկա գրանցում չկա)։ Կարող եք վերականգնել «Արխիվ» բաժնից։",
      noInactive: "Ոչ ակտիվ հաճախորդներ չկան",
      deleteForever: "Ջնջել ընդմիշտ"
    },
    errors: {
      category_in_use: "Այս կատեգորիան դեռ ընթացակարգեր ունի։ Նախ տեղափոխեք կամ ջնջեք դրանք։",
      generic: "Ինչ-որ բան այնպես չգնաց։ Խնդրում ենք կրկին փորձել։",
      photo_consent_required: "Հաճախորդը համաձայնություն չի տվել նկարների համար։ Նշեք այն քարտում։",
      portfolio_consent_required: "Այս հաճախորդը համաձայնություն չի տվել պորտֆոլիոյում հրապարակելու համար։",
      portfolio_subject_required: "Նշեք, թե ով է նկարում։",
      request_failed: "Հարցումը չհաջողվեց։",
      validation_failed: "Տվյալները սխալ են լրացված։",
      invalid_time: "Ժամը պետք է լինի 00:00–23:59 միջակայքում։",
      invalid_date: "Ամսաթիվը սխալ է։",
      time_range_invalid: "Սկզբի ժամը պետք է ավելի վաղ լինի, քան ավարտի ժամը։",
      break_outside_hours: "Ընդմիջումը պետք է լինի աշխատանքային ժամերի ներսում։",
      breaks_overlap: "Ընդմիջումները չպետք է համընկնեն։",
      date_in_past: "Անցած օրվա ժամերը հնարավոր չէ փոխել։",
      duplicate_day: "Շաբաթվա նույն օրը նշված է երկու անգամ։",
      blocked_times_overlap: "Արգելափակված ժամերը նույն օրվա մեջ համընկնում են։",
      unauthorized: "Անհրաժեշտ է վերստին մուտք գործել։",
      invalid_phone: "Հեռախոսահամարը սխալ է։",
      client_phone_exists: "Այս հեռախոսահամարով հաճախորդ արդեն գոյություն ունի։",
      client_not_found: "Հաճախորդը չի գտնվել։",
      booking_not_found: "Գրանցումը չի գտնվել։",
      note_not_found: "Նշումը չի գտնվել։",
      google_event_not_found: "Իրադարձությունը չի գտնվել. թարմացրեք էջը։",
      google_change_failed: "Google Calendar-ը չընդունեց փոփոխությունը։ Փորձեք կրկին կամ փոխեք Google Calendar-ում։",
      photo_not_found: "Լուսանկարը չի գտնվել։",
      template_not_found: "Ձևանմուշը չի գտնվել։",
      invalid_services: "Ընտրված ծառայությունները սխալ են։",
      slot_unavailable: "Ընտրված ժամն այլևս հասանելի չէ։",
      slot_taken: "Այս ժամն արդեն զբաղված է։ Ընտրեք այլ ժամ։",
      personal_event_time: "Այս ժամին Ձեր անձնական իրադարձությունն է։ Ընտրեք այլ ժամ կամ տեղափոխեք իրադարձությունը։",
      booking_status_conflict: "Այս գործողությունը հնարավոր չէ գրանցման ընթացիկ կարգավիճակում։",
      reschedule_option_not_found: "Այս տարբերակն այլևս արդիական չէ։ Կրկին բացեք ժամերի ցանկը։",
      booking_not_owned_by_client: "Գրանցումը չի պատկանում այս հաճախորդին։",
      invalid_file_type: "Ֆայլի ձևաչափը թույլատրված չէ։",
      file_too_large: "Ֆայլը չափազանց մեծ է։",
      instagram_key_rejected: "Instagram-ը չընդունեց բանալին։ Ստուգեք, որ ամբողջն եք պատճենել։",
      instagram_unavailable: "Instagram-ը հիմա չի պատասխանում։ Փորձեք մի փոքր ուշ։",
      file_required: "Անհրաժեշտ է ընտրել ֆայլ։",
      unsupported_file: "Թույլատրվում են միայն .xlsx և .csv ֆայլերը։",
      rows_required: "Ներմուծելու տվյալներ չկան։",
      import_file_empty: "Ներմուծման ֆայլը դատարկ է։",
      booking_id_required: "Գրանցման նույնացուցիչը պարտադիր է։",
      unsupported_action: "Անհայտ գործողություն։",
      service_id_required: "Ծառայության նույնացուցիչը պարտադիր է։",
      service_in_use: "Ծառայությունը հնարավոր չէ ջնջել․ այն օգտագործվում է առաջիկա գրանցումներում։ Չեղարկեք կամ տեղափոխեք դրանք, կամ պարզապես ապաակտիվացրեք ծառայությունը։",
      confirmation_required: "Անհրաժեշտ է հաստատման տեքստը։",
      client_ids_required: "Անհրաժեշտ է ընտրել հաճախորդներ։",
      date_range_required: "Անհրաժեշտ է նշել վավեր ամսաթվերի միջակայք։",
      unsupported_export_format: "Արտահանման ձևաչափը չի աջակցվում։",
      client_id_required: "Հաճախորդի նույնացուցիչը պարտադիր է։",
      storage_corrupted: "Տվյալների ֆայլը վնասված է։ Ոչինչ չի ջնջվել։ Դիմեք ադմինիստրատորին՝ պահուստային պատճենից վերականգնելու համար։",
      reminder_time_in_quiet: "Հիշեցման ժամը չպետք է ընկնի լուռ ժամերի մեջ։",
      client_rules_invalid: "«Կորած» շեմը պետք է մեծ լինի «Ակտիվ» շեմից։",
      booking_not_started: "Այցը դեռ չի սկսվել․ «Չներկայացավ» կարելի է նշել միայն սկսվելուց հետո։"
    }
  },
  ru: {
    nav: {
      dashboard: "Панель",
      calendar: "Календарь",
      bookings: "Записи",
      clients: "Клиенты",
      services: "Услуги",
      schedule: "График",
      portfolio: "Портфолио",
      blog: "Блог",
      sms: "SMS",
      settings: "Настройки",
      logout: "Выйти",
      openSite: "Открыть сайт",
      more: "Ещё"
    },
    common: {
      admin: "Панель управления",
      search: "Поиск",
      save: "Сохранить",
      edit: "Редактировать",
      delete: "Удалить",
      active: "Активно",
      inactive: "Выключено",
      enabled: "Включено",
      disabled: "Выключено",
      remove: "Убрать",
      loading: "Загрузка...",
      saved: "Сохранено",
      none: "нет",
      all: "Все",
      add: "Добавить",
      cancel: "Отменить",
      close: "Закрыть",
      details: "Детали",
      amd: "AMD",
      minutes: "мин",
      language: "Язык"
    },
    dashboard: {
      title: "Панель",
      subtitle: "Обзор заявок, подтверждений и быстрых действий.",
      newRequests: "Новые заявки",
      todayBookings: "Записи сегодня",
      upcomingBookings: "Предстоящие записи",
      cancelledBookings: "Отмененные записи",
      quickActions: "Быстрые действия",
      latestRequests: "Последние заявки",
      sameLogic: "Действия используют ту же бизнес-логику, что и кнопки Telegram.",
      noShowBookings: "Не пришли",
      monthRevenue: "Выручка за месяц",
      monthVisits: "Визиты за месяц"
    },
    calendar: {
      serviceSearch: "Поиск услуги",
      serviceAllCategories: "Все",
      serviceChooseCategory: "Выберите категорию",
      servicePickHint: "Выберите категорию или найдите процедуру по названию.",
      servicesSelected: "Выбрано: {count}",
      noServicesFound: "Услуги не найдены",
      statusConfirmedHint: "Запись, созданная врачом, сразу подтверждается. При необходимости выберите «Ожидает подтверждения».",
      googleEvent: "Google Календарь",
      googleAllDay: "Весь день",
      googleFree: "свободно",
      googleEditTitle: "Событие Google Календаря",
      googleEventName: "Название",
      googleRecurringHint: "Это повторяющееся событие: изменится или удалится только этот раз. Всю серию меняйте в Google Календаре.",
      googleEditHint: "Изменение попадёт и в Google Календарь.",
      googleSaved: "Событие изменено и в Google Календаре.",
      googleDeleted: "Событие удалено и из Google Календаря.",
      googleDeleteConfirm: "Удалить это событие из Google Календаря?",
      googleSave: "Сохранить",
      googleDelete: "Удалить",
      googleOpen: "Открыть в Google Календаре",
      googleEventsTitle: "События Google Календаря",
      googleSyncNow: "Синхронизировать с Google",
      googleSyncedAt: "Google Календарь синхронизирован: {time}",
      googleNeverSynced: "Google Календарь ещё не синхронизирован",
      googleSyncFailed: "Нет связи с Google Календарём, последняя ошибка: {time}",
      googleNotConfigured: "Google Календарь не подключён (обратитесь к администратору)",
      googleSynced: "Синхронизировано",
      title: "Календарь",
      subtitle: "Цветной CRM-календарь с деталями дня и быстрыми действиями.",
      bookingCalendar: "Календарь записей",
      today: "Сегодня",
      previousMonth: "Предыдущий месяц",
      nextMonth: "Следующий месяц",
      noBookingsThisDay: "В этот день записей нет",
      bookings: "Записи",
      details: "Детали",
      search: "Поиск",
      filterByStatus: "Фильтр по статусу",
      filterByCategory: "Фильтр по категории",
      selectedDay: "Выбранный день",
      refresh: "Обновить",
      month: "Месяц",
      week: "Неделя",
      day: "День",
      more: "еще",
      beautyCrm: "Beauty CRM",
      addBooking: "Добавить запись",
      add: "Добавить",
      addWhat: "Что добавить?",
      addPersonalEvent: "Личное событие",
      addPersonalEventHint: "Ваше дело или заметка, клиенты не видят",
      bookingMenuTitle: "Выберите действие",
      bookingMenuRepeat: "Повторить визит",
      bookingMenuRepeatHint: "Новая запись с тем же пациентом и процедурами",
      bookingMenuMove: "Перенести визит",
      bookingMenuMoveHint: "Другой день или время",
      bookingMenuDelete: "Удалить визит",
      bookingMenuDeleteHint: "Убрать из календаря",
      bookingMenuDeleteFuture: "Визит будет отменён, и пациент получит сообщение об отмене. Удалить?",
      bookingMenuDeletePast: "Визит уберётся из календаря, но останется в карточке пациента. Удалить?",
      bookingMenuMoveSave: "Перенести",
      bookingMenuNewDate: "Новый день",
      bookingMenuNewTime: "Новое время",
      bookingMenuDuration: "Длительность: {minutes} мин",
      eventMenuMove: "Перенести",
      eventMenuMoveHint: "Другой день или время",
      eventMenuDelete: "Удалить",
      eventMenuDeleteHint: "Убрать из календаря",
      eventMenuDeleteNote: "Личное событие будет удалено, и это время откроется для записи. Удалить?",
      eventMenuDeleteGoogle: "Событие будет удалено и из Google Календаря. Удалить?",
      eventMenuDeleteRepeating: "Это повторяющееся событие — удалится только в этот день.",
      eventMenuMoveDay: "Событие на весь день — переносится только дата.",
      eventMenuMoved: "Событие перенесено.",
      eventMenuDeleted: "Событие удалено.",
      zoomTaller: "Выше",
      zoomShorter: "Ниже",
      zoomWider: "Шире",
      zoomNarrower: "Уже",
      zoomReset: "Обычный размер",
      zoomHint: "Размер меняется двумя пальцами или Ctrl + колесо мыши",
      addClientBooking: "Запись пациента",
      addClientBookingHint: "Записать клиента на процедуру",
      selectClient: "Выбрать клиента",
      newClient: "Новый клиент",
      date: "Дата",
      time: "Время",
      service: "Услуга",
      confirmed: "Подтверждено",
      pendingConfirmation: "Ожидает подтверждения",
      searchClient: "Поиск клиента",
      searchClientPlaceholder: "Имя, фамилия или телефон",
      noClientsFound: "Клиент не найден. Заполните данные ниже — будет создан новый клиент.",
      clientFoundByPhone: "Клиент с этим телефоном уже есть — выбран автоматически",
      selectedClient: "Выбран клиент",
      totalPrice: "Итого",
      priceWithDiscount: "Со скидкой",
      blacklistWarning: "Клиент в чёрном списке",
      changeClient: "Сменить",
      newClientHint: "Будет создан новый клиент",
      visits: "визитов",
      freeSlot: "Свободно",
      breakTime: "Перерыв",
      blockedTime: "Заблокировано",
      dayOff: "Нерабочий день",
      freeSlots: "свободно",
      summaryTitle: "Итоги за период",
      summaryTotal: "Всего",
      summaryConfirmed: "Подтверждено",
      summaryPending: "Ожидают",
      summaryCancelled: "Отменено",
      summaryCompleted: "Завершено",
      summaryFreeSlots: "Свободных слотов",
      summaryFreeSlotsHint: "Свободные 30-минутные слоты по рабочим часам, без перерывов и блокировок",
      previousPeriod: "Назад",
      year: "Год",
      nextPeriod: "Вперёд",
      summaryNoShow: "Не пришли",
      endTime: "Конец"
    },
    bookings: {
      title: "Записи",
      subtitle: "Ожидающие записи и записи на эту неделю. Остальные можно найти поиском.",
      client: "Клиент",
      phone: "Телефон",
      services: "Услуги",
      date: "Дата",
      time: "Время",
      duration: "Длительность",
      price: "Стоимость",
      status: "Статус",
      comment: "Комментарий",
      createdAt: "Создано",
      confirm: "Подтвердить",
      cancel: "Отменить",
      suggestAnotherTime: "Предложить другое время",
      changeDateTime: "Изменить дату/время",
      callClient: "Позвонить клиенту",
      filterByStatus: "Статус",
      filterByDate: "Дата",
      filterByCategory: "Категория",
      searchPlaceholder: "Искать по имени или телефону",
      allStatuses: "Все статусы",
      allCategories: "Все категории",
      allDates: "Все даты",
      list: "Список записей",
      googleEvent: "Google Calendar event ID",
      telegramMessage: "Telegram message ID",
      attendance: "Ответ на напоминание",
      attendanceAwaiting: "Ждём ответа",
      attendanceConfirmed: "Придёт",
      attendanceDeclined: "Не придёт",
      attendanceNoResponse: "Не ответил",
      attendanceNotAsked: "Ещё не спрашивали",
      cancellationReason: "Причина отмены",
      cancelledByClient: "Отменил клиент",
      confirmedAt: "Подтверждено",
      cancelledAt: "Отменено",
      bookingId: "ID записи",
      markCompleted: "Отметить выполненной",
      createHistory: "Создать историю",
      crmDetailsTitle: "Процедуры",
      crmDetailsSubtitle: "Изменить процедуры (если клиент выбрал не те) и комментарий",
      markNoShow: "Не пришёл",
      markCameAfterAll: "Всё-таки пришёл",
      noShowNotStarted: "Можно отметить только после начала визита"
    },
    clients: {
      auditActionMessage: "отправил сообщение",
      auditActionArchive: "архивировал",
      auditActionRestore: "восстановил",
      title: "Клиенты",
      subtitle: "Клиентская база с поиском по имени или телефону и импортом из Excel.",
      client: "Клиент",
      addClient: "Добавить клиента",
      editClientCard: "Редактировать клиента",
      clientSaved: "Данные клиента сохранены",
      clientGroups: "Группы",
      clearFilter: "Очистить фильтр",
      showingClients: "Показано",
      clientsLabel: "клиентов",
      allClients: "Все клиенты",
      allClientsSubtitle: "Вся клиентская база",
      active: "Активные",
      activeSubtitle: "Недавно активные или записанные",
      sleeping: "Спящие",
      sleepingSubtitle: "Нужно вернуть в коммуникацию",
      lost: "Потерянные",
      lostSubtitle: "Давно не было визита",
      newClient: "Новые",
      newSubtitle: "Новые или недавно созданные",
      withUpcomingBooking: "С будущей записью",
      withUpcomingBookingSubtitle: "Есть предстоящий визит",
      oneVisitClients: "С одним визитом",
      oneVisitClientsSubtitle: "Один визит или запись",
      withoutBookings: "Без записей",
      withoutBookingsSubtitle: "Записей пока нет",
      onlineBookingClients: "Онлайн-запись",
      onlineBookingClientsSubtitle: "Созданы или пришли из онлайн-записи",
      debtors: "С долгом",
      debtorsSubtitle: "Осталось доплатить за визит",
      vip: "VIP",
      vipSubtitle: "Клиенты с VIP-меткой",
      dataConsent: "Согласие на обработку данных",
      marketingConsent: "Акции и поздравления",
      marketingYes: "Согласен(на)",
      marketingNo: "Отказался(ась)",
      marketingUnknown: "Не спрашивали (акции не отправляются)",
      photosConsent: "Согласие на фото «до/после»",
      portfolioConsent: "Согласие на публикацию фото в портфолио",
      consentNotGiven: "Не давал(а)",
      consentWithdrawn: "Отказ / отозвано",
      consentJournal: "Журнал согласий",
      consentJournalEmpty: "Записей пока нет",
      consentKindData: "Обработка данных",
      consentKindMarketing: "Акции и поздравления",
      consentKindPhotos: "Фото «до/после»",
      consentKindPortfolio: "Фото в портфолио",
      consentGranted: "дано",
      consentRevoked: "отозвано",
      consentChannelWebsite: "сайт",
      consentChannelClinic: "в клинике (врач)",
      consentPolicyOld: "по старой редакции политики",
      photosNoConsent: "Чтобы добавить фото, сначала отметьте согласие клиента в окне «Редактировать».",
      privacyRights: "Права клиента",
      exportClientData: "Выгрузить все данные клиента",
      anonymizeClient: "Удалить / обезличить клиента",
      anonymizeTitle: "Удалить данные клиента?",
      anonymizeText: "Будут удалены карточка, фото, заметки, история процедур и согласия. Записи останутся для статистики — без имени и телефона. Отменить это нельзя. Если данные нужны, сначала выгрузите их.",
      anonymizeConfirm: "Понимаю, что это нельзя отменить",
      anonymizeButton: "Удалить навсегда",
      anonymizeDone: "Данные клиента удалены",
      retentionDue: "Срок хранения истёк — пересмотреть",
      retentionFilter: "Срок хранения истёк",
      auditTitle: "Журнал действий",
      auditSubtitle: "Кто, когда и что смотрел, менял или удалял в данных клиентов.",
      auditEmpty: "Записей нет",
      auditWhen: "Когда",
      auditWho: "Кто",
      auditWhat: "Что",
      auditClient: "Клиент",
      auditDetails: "Подробности",
      auditActionView: "смотрел",
      auditActionList: "открыл список",
      auditActionCreate: "добавил",
      auditActionUpdate: "изменил",
      auditActionDelete: "удалил",
      auditActionExport: "выгрузил",
      auditActionAnonymize: "обезличил",
      auditActionConsent: "изменил согласие",
      auditActionImport: "импортировал",
      auditTargetClient: "карточка",
      auditTargetClients: "клиенты",
      auditTargetPhoto: "фото",
      auditTargetNote: "заметка",
      auditTargetProcedure: "процедура",
      auditTargetBooking: "запись",
      auditTargetPortfolio: "портфолио",
      auditTargetCalendar: "календарь",
      auditTargetAudit: "журнал",
      auditDeletedClient: "удалённый клиент",
      consentPolicyVersion: "версия политики",
      discountPercent: "Скидка, %",
      discountManual: "из карточки",
      discountVip: "VIP",
      discountBirthday: "день рождения",
      byRule: "по правилу",
      flagAuto: "Авто (по правилам)",
      flagOn: "Да",
      flagOff: "Нет",
      noDiscount: "Без скидки",
      discountHint: "Действует самая большая скидка — скидки не складываются.",
      blacklist: "Черный список",
      blacklistSubtitle: "Ограниченные клиенты",
      inactive: "Неактивные",
      fullName: "Имя и фамилия",
      middleName: "Отчество",
      firstName: "Имя",
      lastName: "Фамилия",
      phone: "Телефон",
      email: "E-mail",
      comment: "Комментарий",
      balance: "Баланс",
      debt: "Долг",
      paid: "Оплачено",
      totalDebt: "Общий долг",
      debtSettled: "Долг оплачен",
      debtSettleConfirm: "Отметить, что долг за этот визит полностью оплачен?",
      debtHint: "Впишите цену и сколько оплачено, долг посчитается сам. Можно вписать и вручную.",
      oldBalance: "Баланс (из Excel)",
      visitNotInHistory: "Визит состоялся, оплата ещё не отмечена",
      visitAddPayment: "Отметить оплату",
      discount: "Скидка",
      birthDate: "Дата рождения",
      address: "Адрес",
      status: "Статус",
      nonVip: "Не VIP",
      notBlacklisted: "Не в черном списке",
      noDebt: "Без долга",
      sortBy: "Сортировка",
      sortCreatedAt: "По созданию",
      sortName: "По имени",
      sortLastVisitDate: "По последнему визиту",
      sortBalance: "По долгу",
      notes: "Заметки",
      lastVisitDate: "Последний визит",
      visitsCount: "Количество визитов",
      source: "Источник",
      createdAt: "Создано",
      updatedAt: "Обновлено",
      searchPlaceholder: "Искать по имени или телефону",
      importFromExcel: "Импорт из Excel",
      exportExcel: "Экспорт в Excel",
      exportAccess: "Экспорт для Access",
      download: "Скачать",
      chooseFile: "Выбрать файл",
      preview: "Предпросмотр",
      confirmImport: "Подтвердить импорт",
      clearClients: "Очистить клиентов",
      selectAll: "Выбрать всё",
      deselectAll: "Снять выбор",
      deleteSelected: "Удалить выбранных",
      selectedClients: "Выбранные клиенты",
      confirmDelete: "Подтвердить удаление",
      cancelDelete: "Отмена",
      yesDelete: "Да, удалить",
      noClientsSelected: "Клиенты не выбраны",
      deleteConfirmationText: "Вы уверены, что хотите удалить выбранных клиентов? Это действие нельзя отменить.",
      deleteSuccess: "Клиенты успешно удалены",
      deleteError: "Не удалось удалить клиентов",
      clientProfile: "Карточка клиента",
      backToClients: "Назад к клиентам",
      overview: "Обзор",
      history: "История",
      visits: "Визиты",
      procedures: "Услуги",
      preparations: "Препараты",
      bookings: "Записи",
      addVisit: "Добавить визит",
      addProcedure: "Добавить процедуру",
      editProcedure: "Изменить процедуру",
      procedureFromHistory: "из истории",
      addBooking: "Добавить запись",
      addNote: "Добавить заметку",
      addPreparation: "Добавить препарат",
      preparation: "Препарат",
      amount: "Количество",
      unit: "Единица",
      area: "Зона",
      price: "Цена",
      date: "Дата",
      doctorNotes: "Заметки врача",
      procedureSaved: "Процедура сохранена",
      procedureDeleted: "Процедура удалена",
      recordsPerPage: "Строк на странице",
      page: "Страница",
      previous: "Назад",
      next: "Далее",
      emptyTab: "В этом разделе пока нет данных",
      editClient: "Редактировать",
      added: "Добавлено",
      updated: "Обновлено",
      skipped: "Пропущено",
      errors: "Ошибки",
      phoneRequired: "Телефон обязателен",
      invalidPhone: "Неверный телефон",
      duplicateClient: "Повторяющийся клиент",
      validationStatus: "Валидация",
      duplicateStatus: "Дубль",
      detectedColumns: "Найденные столбцы",
      mappedFields: "Сопоставленные поля",
      firstTwentyRows: "Первые 20 строк",
      duplicateBehavior: "Обработка дублей",
      updateExisting: "Обновлять существующих",
      skipDuplicates: "Пропускать дубли",
      totalRows: "Всего строк",
      validRows: "Корректные строки",
      errorRows: "Строки с ошибками",
      duplicateRows: "Дублирующиеся строки",
      importSummary: "Итоги импорта",
      noClients: "Клиентов пока нет",
      photos: "Фотографии",
      uploadPhoto: "Загрузить фото",
      before: "До",
      after: "После",
      document: "Документ",
      other: "Другое",
      deletePhoto: "Удалить фото",
      invalidFileType: "Неверный тип файла",
      fileTooLarge: "Файл слишком большой",
      photoSaved: "Фотография сохранена",
      photoUploaded: "Фото загружено",
      photoDeleted: "Фото удалено",
      somethingWentWrong: "Произошла ошибка",
      validPhotoRequired: "Выберите правильный файл",
      noPhotos: "Фотографий пока нет",
      dropPhoto: "Перетащите фото сюда или выберите файл",
      savePhoto: "Сохранить фото",
      fileHelp: "Поддерживаются только файлы .xlsx и .csv до 5MB.",
      selectedCountLabel: "Выбрано клиентов: {count}",
      exportSectionTitle: "Экспорт / отчёты",
      exportSectionSubtitle: "Рабочая книга Excel и совместимый с Access CSV ZIP из текущих данных CRM.",
      crmNotesTitle: "Заметки CRM",
      crmNotesSubtitle: "Дата, автор, редактирование, удаление и отметка о важности.",
      importantFlag: "Важно",
      pinNote: "Закрепить заметку",
      noServicesFound: "Услуги не найдены",
      selectService: "Выберите услугу"
    },
    services: {
      title: "Услуги",
      subtitle: "Управляйте названиями, описаниями, категориями, ценой, длительностью и активностью.",
      addService: "Добавить услугу",
      editService: "Редактировать услугу",
      deleteService: "Удалить услугу",
      category: "Категория",
      name: "Название",
      description: "Описание",
      duration: "Длительность",
      price: "Стоимость",
      active: "Активно",
      save: "Сохранить услугу",
      priceAmd: "Стоимость AMD",
      durationMinutes: "Длительность в минутах",
      cancelEdit: "Отменить",
      nameHint: "Достаточно написать на одном языке, остальные заполнятся тем же.",
      categoriesTitle: "Категории",
      categoriesHint: "Добавляйте, изменяйте, удаляйте и меняйте порядок, затем нажмите «Сохранить категории».",
      addCategory: "Добавить категорию",
      newCategory: "Новая категория",
      saveCategories: "Сохранить категории",
      moveUp: "Выше",
      moveDown: "Ниже",
      servicesInCategory: "процедур",
      search: "Найти услугу",
      allCategories: "Все категории",
      moveBeforeDelete: "В этой категории процедур: {count}. Перед удалением выберите, в какую категорию их перенести.",
      moveTo: "Перенести в",
      deleteCategory: "Удалить категорию",
      doneEditing: "Готово"
    },
    schedule: {
      title: "График",
      subtitle: "Управляйте рабочими днями, часами, перерывами и закрытыми слотами.",
      workingDays: "Рабочие дни",
      workingHours: "Рабочие часы",
      breaks: "Перерывы",
      blockedTime: "Закрытое время",
      dayOff: "Выходной",
      addBlockedTime: "Добавить закрытое время",
      start: "Начало",
      end: "Конец",
      reason: "Причина",
      saveWorkingHours: "Сохранить рабочие часы",
      noBreaks: "перерывов нет"
    },
    portfolio: {
      filtersTitle: "Фильтры",
      searchCaption: "Поиск по подписи",
      category: "Категория",
      procedure: "Процедура",
      photoDate: "Дата",
      noCategory: "Без категории",
      notChosen: "Не выбрано",
      allCategories: "Все категории",
      allProcedures: "Все процедуры",
      visibility: "На сайте",
      visibilityActive: "Показаны на сайте",
      visibilityHidden: "Скрыты",
      dateFrom: "С",
      dateTo: "По",
      needsAttention: "Только требующие внимания",
      resetFilters: "Сбросить фильтры",
      showingCount: "Показано {shown} из {total}",
      emptyFiltered: "С такими фильтрами фото нет.",
      bulkTitle: "Добавить сразу несколько фото",
      bulkHint: "Сначала выберите, кто на фото и какая процедура, затем выберите или перетащите сюда фото. Подпись заполнится названием процедуры или категории, потом её можно изменить.",
      bulkChooseFiles: "Выбрать фото",
      bulkDrop: "или перетащите фото сюда",
      bulkUploading: "Загрузка: {done}/{total}…",
      bulkDone: "Добавлено фото: {count}",
      bulkFailed: "Не удалось загрузить: {names}",
      bulkSubjectRequired: "Сначала укажите, кто на фото",
      showOnSiteNow: "Сразу показать на сайте",
      selectPhoto: "Выбрать фото",
      selectAllShown: "Выбрать показанные",
      clearSelection: "Снять выбор",
      selectedCount: "Выбрано: {count}",
      bulkShow: "Показать на сайте",
      bulkHide: "Скрыть с сайта",
      bulkSetCategory: "Назначить категорию",
      bulkDelete: "Удалить выбранные",
      confirmDelete: "Удалить это фото из портфолио?",
      confirmBulkDelete: "Удалить выбранные фото из портфолио ({count})?",
      moveUp: "Переместить вперёд",
      moveDown: "Переместить назад",
      moveFirst: "Сделать первым",
      moveLast: "Сделать последним",
      dragHint: "Чтобы изменить порядок, перетащите карточку или используйте стрелки.",
      quickEdit: "Быстрая правка",
      showOnSite: "Показать",
      hideOnSite: "Скрыть",
      fullEdit: "Полная правка",
      cancelEdit: "Отменить правку",
      title: "Портфолио",
      subtitle: "Управляйте фото, трехъязычными подписями, порядком и видимостью.",
      addPhoto: "Добавить фото",
      editCaption: "Редактировать подпись",
      deletePhoto: "Удалить фото",
      changeOrder: "Изменить порядок",
      active: "Активно",
      imageUrl: "URL фото",
      caption: "Подпись",
      subject: "Кто на фото",
      subjectChoose: "Выберите…",
      subjectNoClient: "Нет клиента (интерьер, оборудование, врач)",
      subjectHint: "Фото клиента можно добавить только с его отдельным согласием на портфолио (отмечается в карточке клиента). В списке — только клиенты с таким согласием.",
      subjectMissing: "Укажите, кто на фото",
      subjectHidden: "Скрыто на сайте: клиент отозвал согласие",
      savePhoto: "Сохранить фото",
      editPhoto: "Редактировать фото"
    },
    settings: {
      checkOnMap: "Проверить в Google Maps",
      addressMapHint: "На сайте адрес открывает Google Maps (на телефоне — приложение «Карты»). Проверьте, что карта показывает правильное место. Для ссылки на карту в сообщениях используйте {{mapsLink}}.",
      title: "Настройки",
      subtitle: "Контакты клиники и подключённые сервисы.",
      address: "Адрес",
      phone: "Телефон",
      instagram: "Instagram URL",
      telegramChatId: "Telegram Chat ID",
      googleCalendarId: "Google Calendar ID",
      googleCalendarEnabled: "Google Calendar включен",
      bookingHorizonDays: "Период записи в днях",
      minBookingLeadMinutes: "Минимальный запас до записи (минуты)",
      saveSettings: "Сохранить настройки",
      doctorAbout: "Текст о враче",
      retentionYears: "Срок хранения данных клиентов без визитов (лет)",
      retentionHint: "Клиенты без визитов дольше этого срока помечаются для пересмотра (фильтр «Срок хранения истёк» в списке). Ничего не удаляется автоматически.",
      privacySection: "Персональные данные",
      backupsEncrypted: "Резервные копии шифруются (BACKUP_ENCRYPTION_KEY).",
      backupsNotEncrypted: "Внимание: BACKUP_ENCRYPTION_KEY не задан — резервные копии НЕ шифруются. Добавьте его в .env.local.",
      clinicSection: "Клиника",
      clinicSectionHint: "Название, адрес и ссылки показываются на сайте, в сообщениях клиентам, в Telegram-ботах и в политике конфиденциальности.",
      clinicName: "Название клиники",
      doctorName: "Имя врача",
      specialization: "Специализация",
      facebook: "Facebook URL",
      clientRulesTitle: "Клиенты: группы, VIP, чёрный список, скидки",
      clientRulesHint: "Группы считаются автоматически по визитам. Отметка врача вручную всегда главнее.",
      newClientDays: "«Новый» — создан за последние (дней)",
      activeDays: "«Активный» — визит за последние (дней)",
      lostDays: "«Потерянный» — нет визита больше (дней)",
      vipAuto: "VIP автоматически по правилу",
      vipMinVisits: "VIP от числа визитов",
      vipMinSpent: "VIP от суммы, ֏",
      vipDiscountPercent: "Скидка VIP, %",
      blacklistAuto: "Чёрный список автоматически по правилу",
      blacklistNoShows: "Чёрный список от числа «не пришёл»",
      birthdayTitle: "День рождения",
      birthdayDiscountPercent: "Скидка на день рождения, %",
      birthdayDiscountDays: "Скидка на день рождения действует (дней)",
      zeroDisables: "0 — не использовать",
      integrationWarning: "Если сервис не подключён, он работает в демо-режиме — ничего не отправляется."
    },
    sms: {
      typeGroupMessage: "Групповое сообщение",
      typeScheduleChange: "Запись отменена (изменились часы)",
      typeSmsAutoReply: "Автоответ на SMS (ссылка для записи)",
      title: "Управление SMS",
      subtitle: "Запланированные и отправленные SMS, шаблоны и ручная отправка.",
      tabScheduled: "Запланированные SMS",
      tabArchive: "Отправленные SMS",
      tabTemplates: "Шаблоны",
      tabManual: "Отправить вручную",
      tabSettings: "Настройки",
      provider: "Провайдер",
      autoSend: "Автоотправка",
      statusMock: "Демо-режим (только запись в журнал)",
      statusDemo: "Демо-режим",
      demoModeNote:
        "Демо-режим: реальный SMS-провайдер не подключён, клиентам ничего не отправляется. Сообщения сохраняются в очереди.",
      demoNotSent: "Демо-режим: сообщение не отправлено и остаётся в очереди.",
      statusReal: "Реальный провайдер",
      autoSendOn: "Включена",
      autoSendOff: "Выключена",
      safetyMockNote: "SMS не подключены: сообщения только записываются в журнал, реально не отправляются.",
      safetyRealOffNote:
        "Автоотправка выключена: SMS создаются в очереди, но не отправляются.",
      client: "Клиент",
      phone: "Телефон",
      type: "Тип",
      message: "Сообщение",
      scheduledAt: "Запланировано",
      status: "Статус",
      sentAt: "Отправлено",
      providerColumn: "Провайдер",
      error: "Ошибка",
      createdAt: "Создано",
      actions: "Действия",
      attempts: "Попытки",
      statusScheduled: "Запланировано",
      statusSent: "Отправлено",
      statusFailed: "Не удалось отправить",
      statusCancelled: "Отменено",
      statusSkipped: "Пропущено",
      typeConfirmation: "Подтверждение",
      typeReminder: "Напоминание",
      typeCancelled: "Отмена",
      typeRescheduled: "Перенос",
      typeBirthday: "День рождения",
      typeLoyalty: "Лояльность / акция",
      typeCustom: "Другое",
      typeTelegramStartHelp: "Telegram: открыли бота без ссылки",
      templatesHint: "У каждого сообщения три языка: клиент получает его на языке, на котором записывался на сайте. Если текст на языке выключен, уходит армянский.",
      resetTemplate: "Вернуть исходный текст",
      smsLength: "Длина SMS",
      smsParts: "частей SMS",
      templateLanguageHy: "Армянский",
      templateLanguageRu: "Русский",
      templateLanguageEn: "Английский",
      typePending: "Заявка получена",
      typeRescheduleOffer: "Предложение другого времени",
      typeReplyHint: "Подсказка для ответа (SMS)",
      typeAttendanceConfirmed: "Ответ на «Приду»",
      typeAttendanceAskReason: "Ответ на «Не приду»",
      typeAttendanceReasonThanks: "Спасибо за причину",
      typeTelegramLinked: "Telegram подключён",
      typeMarketingStopped: "Отписка от акций",
      cancelSms: "Отменить SMS",
      resend: "Отправить повторно",
      sendNow: "Отправить сейчас",
      generateReminders: "Проверить и отправить сейчас",
      remindersGenerated: "Проверка выполнена",
      saved: "Сохранено",
      manualSubtitle: "Выберите клиентов и отправьте birthday/loyalty/custom SMS.",
      filterLabel: "Фильтр",
      filterAll: "Все клиенты",
      filterVip: "VIP клиенты",
      filterActive: "Активные клиенты",
      filterSleeping: "Спящие клиенты",
      filterNew: "Новые",
      filterLost: "Потерянные",
      filterUpcoming: "С будущей записью",
      filterBirthdayWeek: "День рождения на этой неделе",
      filterBirthdayMonth: "День рождения в этом месяце",
      chooseType: "Выберите тип",
      chooseTemplate: "Выберите шаблон",
      customMessage: "Свой текст",
      customMessageHint: "Используйте переменные {{clientName}}, {{discount}}.",
      discount: "Скидка",
      preview: "Предпросмотр",
      previewEmpty: "Выберите клиента и шаблон для предпросмотра.",
      send: "Отправить",
      selectedCount: "Выбрано",
      selectClientsHint: "Выберите хотя бы одного клиента.",
      confirmTitle: "Подтвердите отправку",
      confirmText:
        "Вы собираетесь отправить SMS выбранным клиентам. Продолжить?",
      recipients: "Получатели",
      resultDispatched: "Отправлено",
      resultScheduled: "В очереди",
      resultSkipped: "Пропущено",
      resultDuplicates: "Дубли",
      resultTotal: "Всего",
      noRecipients: "Клиенты не выбраны",
      availableVariables: "Доступные переменные",
      autoSendEnabled: "Автоотправка (реальный провайдер)",
      autoSendEnabledHint: "Для безопасности реальные SMS уйдут, только когда SMS-сервис будет подключён на сервере.",
      reminderEnabled: "Создание напоминаний",
      reminderOffsets: "Когда отправлять напоминание",
      offsetSameDay: "В день записи",
      offset1: "За 1 день",
      offset2: "За 2 дня",
      offset3: "За 3 дня",
      reminderTime: "Время",
      quietHours: "Тихие часы",
      quietHoursHint: "В эти часы сообщения клиентам не отправляются — они уйдут, когда тихие часы закончатся. Исключение — ответы на сообщения самого клиента.",
      quietFrom: "С",
      quietTo: "до",
      reminderTimeInQuiet: "Время напоминания не должно попадать в тихие часы.",
      birthdayAutoEnabled: "Автоматическое поздравление с днём рождения",
      birthdayAutoHint: "Утром в день рождения клиент получает поздравление со скидкой (процент и срок — Настройки → Клиенты). Врач получает список в Telegram.",
      noScheduled: "Нет запланированных SMS",
      noLogs: "Отправленных SMS пока нет",
      refresh: "Обновить",
      sendNowDisabledNote:
        "Автоотправка выключена: сообщение остаётся в очереди.",
      selectAll: "Выбрать всех",
      deselectAll: "Снять выбор",
      sendDisabledReal:
        "Реальный провайдер: автоотправка выключена, SMS останутся в очереди.",
      senderPhone: "Номер отправителя",
      notConfigured: "не настроен"
    },
    channels: {
      title: "Канал связи",
      hint: "Куда клиенту удобнее получать напоминания",
      column: "Канал",
      filterAll: "Все каналы",
      saved: "Канал сохранён",
      statusTitle: "Каналы сообщений",
      notConnected: "Не подключён — демо-режим (только запись в журнал)",
      connected: "Подключён",
      demoExplanation: "Сообщения ставятся в очередь в канал, выбранный клиентом. Пока канал не подключён, реально ничего не отправляется."
    },
    rating: {
      title: "Рейтинг активности",
      subtitle: "Лучшие клиенты по числу визитов и сумме",
      rank: "Место",
      client: "Клиент",
      visits: "Визиты",
      spent: "Сумма",
      lastVisit: "Последний визит",
      activeBadge: "Активный",
      activeHint: "Визит за последние 180 дней или есть будущая запись",
      topHint: "Место в рейтинге активности",
      empty: "Пока нет завершённых визитов",
      allClients: "Все клиенты",
      sortVisits: "По числу визитов",
      sortSpent: "По сумме",
      segment: "Сегмент",
      segmentSleeping: "Спящий",
      segmentLost: "Потерянный",
      segmentNew: "Новый"
    },
    status: {
      pending: "Ожидает",
      confirmed: "Подтверждено",
      cancelled: "Отменено",
      reschedule_requested: "Предложено другое время",
      completed: "Завершено",
      no_show: "Не пришёл"
    },
    categories: {
      all: "Все",
      consultation: "Консультация",
      fillers: "Филлеры",
      lips: "Губы",
      botox: "Ботулинотерапия",
      biorevitalization: "Биоревитализация",
      collagen: "Коллагенотерапия",
      ultraformer: "UltraFormer",
      mesotherapy: "Мезотерапия",
      skincare: "Уход за кожей"
    },
    weekdays: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"],
    login: {
      passwordLabel: "Пароль",
      submit: "Войти",
      hint: "Введите пароль администратора.",
      invalidPassword: "Неверный пароль",
      tooManyAttempts: "Слишком много попыток входа. Повторите через 15 минут.",
      demoHint: "Демо-режим, пароль:"
    },
    groupMessage: {
      open: "Отправить сообщение",
      title: "Сообщение выбранным клиентам",
      recipients: "Получателей: {count}",
      byChannel: "Автоматически уходит по SMS или в Telegram: SMS {sms}, Telegram {telegram}. Клиенты с WhatsApp ({whatsapp}) получат SMS (в WhatsApp можно написать вручную: «Вручную в WhatsApp»). Если клиент не открыл бот Telegram, уйдёт SMS.",
      purpose: "Тип сообщения",
      purposeOffer: "Акция или новость (только согласившимся)",
      purposeInfo: "Важная информация (всем, напр. клиника закрыта)",
      noConsentCount: "Без согласия на акции: {count} (сообщение не получат)",
      text: "Текст",
      textHint: "{{clientName}} заменится именем клиента.",
      send: "Отправить",
      sending: "Отправка: {done}/{total}…",
      confirm: "Отправить сообщение? Получателей: {count}",
      resultTitle: "Результат",
      resultSummary: "Отправлено: {sent}, в очереди: {queued}, не отправлено: {notSent}",
      columnClient: "Клиент",
      columnChannel: "Выбранный канал",
      columnResult: "Результат",
      status_sent: "Отправлено",
      status_sent_sms_fallback: "Отправлено по SMS (канал недоступен)",
      status_queued: "В очереди: уйдёт {time}",
      status_queuedOff: "В очереди (автоотправка выключена)",
      status_retrying: "Не удалось, повторим попытку",
      status_failed: "Не удалось",
      status_skipped_no_consent: "Пропущено: нет согласия на акции",
      status_skipped_invalid_phone: "Пропущено: неверный номер",
      status_skipped_archived: "Пропущено: в архиве",
      status_not_found: "Клиент не найден",
      selectAllFiltered: "Выбрать всех найденных ({count})"
    },
    dayPlan: {
      noteAdd: "Личная заметка",
      noteTitleNew: "Новая личная заметка",
      noteTitleEdit: "Личная заметка",
      noteHint: "Видите только вы. Указанное время закрывается для записи (заметка на весь день ничего не закрывает).",
      noteText: "Заметка",
      noteWholeDay: "На весь день",
      noteFrom: "Начало",
      noteTo: "Конец",
      noteDelete: "Удалить заметку",
      noteDeleteConfirm: "Удалить эту заметку?",
      noteSaved: "Заметка сохранена",
      noteDeleted: "Заметка удалена",
      dayHoursOpen: "Часы дня",
      dayHoursTitle: "Рабочие часы дня",
      dayHoursHint: "Изменение касается только этого дня. Недельный график меняется в разделе «График».",
      weeklyHours: "По недельному графику: {hours}",
      weeklyOff: "выходной",
      modeWorking: "Рабочий день (другие часы)",
      modeOff: "Выходной",
      specialHours: "Особое расписание",
      workStart: "Начало",
      workEnd: "Конец",
      breaks: "Перерывы",
      addBreak: "Добавить перерыв",
      removeBreak: "Удалить перерыв",
      reason: "Причина (видите только вы)",
      resetWeekly: "Вернуть недельный график",
      save: "Сохранить",
      saved: "Часы дня сохранены",
      changedBadge: "Изменённые часы",
      offBadge: "Выходной",
      affectedTitle: "Есть записи, которые не помещаются в новые часы",
      affectedHint: "Эти записи ({count}) не помещаются в новые часы. После подтверждения они будут отменены.",
      notifyClients: "Сообщить клиентам и отправить ссылку для записи (в их канале, при необходимости — SMS)",
      confirmMove: "Подтвердить и отменить записи",
      back: "Назад",
      resultTitle: "Сохранено",
      resultMoved: "Отменено записей: {count}",
      noBookingLink: "В сообщениях нет ссылки на запись: не указан адрес сайта (PUBLIC_SITE_URL). Клиенты увидят только телефон клиники.",
      status_not_notified: "Отменён, сообщение не отправлялось",
      status_not_cancelled: "Не удалось отменить",
      columnVisit: "Визит"
    },
    clientsBulk: {
      tabAll: "Все",
      tabOnline: "Записались онлайн",
      tabDoctor: "Добавлены врачом",
      tabArchive: "Архив",
      tabsLabel: "Откуда клиенты",
      originOnline: "Онлайн",
      originDoctor: "Врач",
      archiveHint: "Клиенты в архиве скрыты из списков и не получают акций и групповых сообщений. Их можно восстановить. Новая запись автоматически возвращает клиента в список.",
      archivedAt: "В архиве с {date}",
      remove: "В архив",
      confirmRemove: "Перенести клиентов в архив ({count})? Данные не удаляются, их можно восстановить во вкладке «Архив».",
      removed: "Перенесено в архив: {count}",
      restore: "Восстановить",
      restored: "Восстановлено: {count}",
      blacklistAdd: "В чёрный список",
      blacklistRemove: "Убрать из чёрного списка",
      confirmBlacklist: "Добавить клиентов в чёрный список ({count})?",
      blacklisted: "Добавлено в чёрный список: {count}",
      unblacklisted: "Убрано из чёрного списка: {count}",
      removeInactive: "Архивировать неактивных",
      confirmRemoveInactive: "Перенести в архив неактивных клиентов ({count}): без визитов больше {days} дней и без будущих записей? Их можно восстановить во вкладке «Архив».",
      noInactive: "Неактивных клиентов нет",
      deleteForever: "Удалить навсегда"
    },
    errors: {
      category_in_use: "В этой категории ещё есть процедуры. Сначала перенесите или удалите их.",
      generic: "Что-то пошло не так. Пожалуйста, попробуйте ещё раз.",
      photo_consent_required: "Нет согласия клиента на фото. Отметьте его в карточке клиента.",
      portfolio_consent_required: "У этого клиента нет согласия на публикацию в портфолио.",
      portfolio_subject_required: "Укажите, кто на фото.",
      request_failed: "Не удалось выполнить запрос.",
      validation_failed: "Данные заполнены неверно.",
      invalid_time: "Время должно быть в диапазоне 00:00–23:59.",
      invalid_date: "Неверная дата.",
      time_range_invalid: "Время начала должно быть раньше времени окончания.",
      break_outside_hours: "Перерыв должен быть внутри рабочего времени.",
      breaks_overlap: "Перерывы не должны пересекаться.",
      date_in_past: "Часы прошедшего дня изменить нельзя.",
      duplicate_day: "Один и тот же день недели указан дважды.",
      blocked_times_overlap: "Заблокированные интервалы в один день пересекаются.",
      unauthorized: "Необходимо войти заново.",
      invalid_phone: "Неверный номер телефона.",
      client_phone_exists: "Клиент с таким номером телефона уже существует.",
      client_not_found: "Клиент не найден.",
      booking_not_found: "Запись не найдена.",
      note_not_found: "Заметка не найдена.",
      google_event_not_found: "Событие не найдено: обновите страницу.",
      google_change_failed: "Google Календарь не принял изменение. Попробуйте ещё раз или измените в Google Календаре.",
      photo_not_found: "Фотография не найдена.",
      template_not_found: "Шаблон не найден.",
      invalid_services: "Выбранные услуги указаны неверно.",
      slot_unavailable: "Выбранное время больше недоступно.",
      slot_taken: "Это время уже занято. Выберите другое.",
      personal_event_time: "В это время у вас личное событие. Выберите другое время или перенесите событие.",
      booking_status_conflict: "Это действие невозможно при текущем статусе записи.",
      reschedule_option_not_found: "Этот вариант устарел. Откройте список времени заново.",
      booking_not_owned_by_client: "Запись не принадлежит этому клиенту.",
      invalid_file_type: "Недопустимый тип файла.",
      file_too_large: "Файл слишком большой.",
      instagram_key_rejected: "Instagram не принял ключ. Проверьте, что он скопирован целиком.",
      instagram_unavailable: "Instagram сейчас не отвечает. Попробуйте чуть позже.",
      file_required: "Необходимо выбрать файл.",
      unsupported_file: "Поддерживаются только файлы .xlsx и .csv.",
      rows_required: "Нет данных для импорта.",
      import_file_empty: "Файл импорта пуст.",
      booking_id_required: "Требуется идентификатор записи.",
      unsupported_action: "Неизвестное действие.",
      service_id_required: "Требуется идентификатор услуги.",
      service_in_use: "Нельзя удалить услугу: она есть в предстоящих записях. Отмените или перенесите их, либо просто сделайте услугу неактивной.",
      confirmation_required: "Требуется текст подтверждения.",
      client_ids_required: "Необходимо выбрать клиентов.",
      date_range_required: "Необходимо указать корректный диапазон дат.",
      unsupported_export_format: "Формат экспорта не поддерживается.",
      client_id_required: "Требуется идентификатор клиента.",
      storage_corrupted: "Файл с данными повреждён. Ничего не удалено. Обратитесь к администратору, чтобы восстановить его из резервной копии.",
      reminder_time_in_quiet: "Время напоминания не должно попадать в тихие часы.",
      client_rules_invalid: "Порог «Потерянный» должен быть больше порога «Активный».",
      booking_not_started: "Визит ещё не начался — «Не пришёл» можно отметить только после начала."
    }
  },
  en: {
    nav: {
      dashboard: "Dashboard",
      calendar: "Calendar",
      bookings: "Bookings",
      clients: "Clients",
      services: "Services",
      schedule: "Schedule",
      portfolio: "Portfolio",
      blog: "Blog",
      sms: "SMS",
      settings: "Settings",
      logout: "Logout",
      openSite: "Open site",
      more: "More"
    },
    common: {
      admin: "Admin panel",
      search: "Search",
      save: "Save",
      edit: "Edit",
      delete: "Delete",
      active: "Active",
      inactive: "Inactive",
      enabled: "Enabled",
      disabled: "Disabled",
      remove: "Remove",
      loading: "Loading...",
      saved: "Saved",
      none: "none",
      all: "All",
      add: "Add",
      cancel: "Cancel",
      close: "Close",
      details: "Details",
      amd: "AMD",
      minutes: "min",
      language: "Language"
    },
    dashboard: {
      title: "Dashboard",
      subtitle: "Operational overview for requests, confirmations, and quick admin actions.",
      newRequests: "New requests",
      todayBookings: "Today bookings",
      upcomingBookings: "Upcoming bookings",
      cancelledBookings: "Cancelled bookings",
      quickActions: "Quick actions",
      latestRequests: "Latest requests",
      sameLogic: "Actions use the same business logic as Telegram buttons.",
      noShowBookings: "No-shows",
      monthRevenue: "Revenue this month",
      monthVisits: "Visits this month"
    },
    calendar: {
      serviceSearch: "Search services",
      serviceAllCategories: "All",
      serviceChooseCategory: "Choose a category",
      servicePickHint: "Choose a category or search by name.",
      servicesSelected: "Selected: {count}",
      noServicesFound: "No services found",
      statusConfirmedHint: "Bookings added by the doctor are confirmed right away. Choose “Pending confirmation” if needed.",
      googleEvent: "Google Calendar",
      googleAllDay: "All day",
      googleFree: "free",
      googleEditTitle: "Google Calendar event",
      googleEventName: "Title",
      googleRecurringHint: "This is a repeating event: only this occurrence changes or is deleted. Change the whole series in Google Calendar.",
      googleEditHint: "The change goes to Google Calendar too.",
      googleSaved: "The event was changed in Google Calendar too.",
      googleDeleted: "The event was deleted from Google Calendar too.",
      googleDeleteConfirm: "Delete this event from Google Calendar?",
      googleSave: "Save",
      googleDelete: "Delete",
      googleOpen: "Open in Google Calendar",
      googleEventsTitle: "Google Calendar events",
      googleSyncNow: "Sync with Google",
      googleSyncedAt: "Google Calendar synced: {time}",
      googleNeverSynced: "Google Calendar not synced yet",
      googleSyncFailed: "Cannot reach Google Calendar, last error: {time}",
      googleNotConfigured: "Google Calendar is not connected (ask the administrator)",
      googleSynced: "Synced",
      title: "Calendar",
      subtitle: "Color-coded CRM calendar with day details and quick actions.",
      bookingCalendar: "Booking calendar",
      today: "Today",
      previousMonth: "Previous month",
      nextMonth: "Next month",
      noBookingsThisDay: "No bookings this day",
      bookings: "Bookings",
      details: "Details",
      search: "Search",
      filterByStatus: "Filter by status",
      filterByCategory: "Filter by category",
      selectedDay: "Selected day",
      refresh: "Refresh",
      month: "Month",
      week: "Week",
      day: "Day",
      more: "more",
      beautyCrm: "Beauty CRM",
      addBooking: "Add booking",
      add: "Add",
      addWhat: "What to add?",
      addPersonalEvent: "Personal event",
      addPersonalEventHint: "Your own plan or note, clients do not see it",
      bookingMenuTitle: "Choose an action",
      bookingMenuRepeat: "Repeat the visit",
      bookingMenuRepeatHint: "A new booking with the same client and treatments",
      bookingMenuMove: "Move the visit",
      bookingMenuMoveHint: "Another day or time",
      bookingMenuDelete: "Delete the visit",
      bookingMenuDeleteHint: "Remove it from the calendar",
      bookingMenuDeleteFuture: "The visit will be cancelled and the client will get a cancellation message. Delete?",
      bookingMenuDeletePast: "The visit leaves the calendar but stays in the client's card. Delete?",
      bookingMenuMoveSave: "Move",
      bookingMenuNewDate: "New day",
      bookingMenuNewTime: "New time",
      bookingMenuDuration: "Duration: {minutes} min",
      eventMenuMove: "Move",
      eventMenuMoveHint: "Another day or time",
      eventMenuDelete: "Delete",
      eventMenuDeleteHint: "Remove from the calendar",
      eventMenuDeleteNote: "The personal event will be deleted and this time will open for booking. Delete?",
      eventMenuDeleteGoogle: "The event will also be deleted from Google Calendar. Delete?",
      eventMenuDeleteRepeating: "This is a repeating event — only this day's occurrence is deleted.",
      eventMenuMoveDay: "All-day event — only the day moves.",
      eventMenuMoved: "Event moved.",
      eventMenuDeleted: "Event deleted.",
      zoomTaller: "Taller",
      zoomShorter: "Shorter",
      zoomWider: "Wider",
      zoomNarrower: "Narrower",
      zoomReset: "Normal size",
      zoomHint: "Change the size with two fingers or Ctrl + mouse wheel",
      addClientBooking: "Client booking",
      addClientBookingHint: "Book a client for a treatment",
      selectClient: "Select client",
      newClient: "New client",
      date: "Date",
      time: "Time",
      service: "Service",
      confirmed: "Confirmed",
      pendingConfirmation: "Pending confirmation",
      searchClient: "Find a client",
      searchClientPlaceholder: "Name, surname or phone",
      noClientsFound: "No client found. Fill in the details below to create a new client.",
      clientFoundByPhone: "A client with this phone already exists and was selected automatically",
      selectedClient: "Selected client",
      totalPrice: "Total",
      priceWithDiscount: "With discount",
      blacklistWarning: "The client is on the blacklist",
      changeClient: "Change",
      newClientHint: "A new client will be created",
      visits: "visits",
      freeSlot: "Free",
      breakTime: "Break",
      blockedTime: "Blocked",
      dayOff: "Non-working day",
      freeSlots: "free",
      summaryTitle: "Summary for the period",
      summaryTotal: "Total",
      summaryConfirmed: "Confirmed",
      summaryPending: "Pending",
      summaryCancelled: "Cancelled",
      summaryCompleted: "Completed",
      summaryFreeSlots: "Free slots",
      summaryFreeSlotsHint: "Free 30-minute slots within working hours, excluding breaks and blocked time",
      previousPeriod: "Previous",
      year: "Year",
      nextPeriod: "Next",
      summaryNoShow: "No-shows",
      endTime: "End"
    },
    bookings: {
      title: "Bookings",
      subtitle: "Waiting bookings and this week's bookings. Find the others by search.",
      client: "Client",
      phone: "Phone",
      services: "Services",
      date: "Date",
      time: "Time",
      duration: "Duration",
      price: "Price",
      status: "Status",
      comment: "Comment",
      createdAt: "Created at",
      confirm: "Confirm",
      cancel: "Cancel",
      suggestAnotherTime: "Suggest another time",
      changeDateTime: "Change date/time",
      callClient: "Call client",
      filterByStatus: "Status",
      filterByDate: "Date",
      filterByCategory: "Category",
      searchPlaceholder: "Search by name or phone",
      allStatuses: "All statuses",
      allCategories: "All categories",
      allDates: "All dates",
      list: "Booking list",
      googleEvent: "Google Calendar event ID",
      telegramMessage: "Telegram message ID",
      attendance: "Reply to the reminder",
      attendanceAwaiting: "Waiting for a reply",
      attendanceConfirmed: "Will come",
      attendanceDeclined: "Won't come",
      attendanceNoResponse: "No reply",
      attendanceNotAsked: "Not asked yet",
      cancellationReason: "Cancellation reason",
      cancelledByClient: "Cancelled by the client",
      confirmedAt: "Confirmed at",
      cancelledAt: "Cancelled at",
      bookingId: "Booking ID",
      markCompleted: "Mark completed",
      createHistory: "Create history",
      crmDetailsTitle: "Procedures",
      crmDetailsSubtitle: "Change the procedures (if the client picked the wrong ones) and the comment",
      markNoShow: "No-show",
      markCameAfterAll: "Came after all",
      noShowNotStarted: "Available only after the visit has started"
    },
    clients: {
      auditActionMessage: "sent a message",
      auditActionArchive: "archived",
      auditActionRestore: "restored",
      title: "Clients",
      subtitle: "Client database with name or phone search and Excel import.",
      client: "Client",
      addClient: "Add client",
      editClientCard: "Edit client",
      clientSaved: "Client saved",
      clientGroups: "Groups",
      clearFilter: "Clear filter",
      showingClients: "Showing",
      clientsLabel: "clients",
      allClients: "All clients",
      allClientsSubtitle: "Full client database",
      active: "Active",
      activeSubtitle: "Recently active or booked",
      sleeping: "Sleeping",
      sleepingSubtitle: "Needs follow-up",
      lost: "Lost",
      lostSubtitle: "No visit for a long time",
      newClient: "New",
      newSubtitle: "New or recently created",
      withUpcomingBooking: "With upcoming booking",
      withUpcomingBookingSubtitle: "Has a future appointment",
      oneVisitClients: "One-visit clients",
      oneVisitClientsSubtitle: "One visit or booking",
      withoutBookings: "Without bookings",
      withoutBookingsSubtitle: "No bookings yet",
      onlineBookingClients: "Online booking clients",
      onlineBookingClientsSubtitle: "Created from online booking",
      debtors: "Debtors",
      debtorsSubtitle: "Still owe for a visit",
      vip: "VIP",
      vipSubtitle: "Clients marked VIP",
      dataConsent: "Consent to data processing",
      marketingConsent: "Offers and greetings",
      marketingYes: "Agreed",
      marketingNo: "Refused",
      marketingUnknown: "Not asked (no offers are sent)",
      photosConsent: "Consent to before/after photos",
      portfolioConsent: "Consent to show photos in the portfolio",
      consentNotGiven: "Not given",
      consentWithdrawn: "Refused / withdrawn",
      consentJournal: "Consent journal",
      consentJournalEmpty: "No records yet",
      consentKindData: "Data processing",
      consentKindMarketing: "Offers and greetings",
      consentKindPhotos: "Before/after photos",
      consentKindPortfolio: "Photos in the portfolio",
      consentGranted: "given",
      consentRevoked: "withdrawn",
      consentChannelWebsite: "website",
      consentChannelClinic: "in the clinic (doctor)",
      consentPolicyOld: "under an older policy version",
      photosNoConsent: "To add photos, first record the client's consent in the Edit window.",
      privacyRights: "Client rights",
      exportClientData: "Download all client data",
      anonymizeClient: "Delete / anonymize client",
      anonymizeTitle: "Delete the client's data?",
      anonymizeText: "The card, photos, notes, procedure history and consents will be deleted. Bookings stay for statistics, without name or phone. This cannot be undone. Download the data first if you need it.",
      anonymizeConfirm: "I understand this cannot be undone",
      anonymizeButton: "Delete for good",
      anonymizeDone: "The client's data has been deleted",
      retentionDue: "Retention period over: review",
      retentionFilter: "Retention period over",
      auditTitle: "Activity log",
      auditSubtitle: "Who viewed, changed or deleted client data, and when.",
      auditEmpty: "No entries",
      auditWhen: "When",
      auditWho: "Who",
      auditWhat: "What",
      auditClient: "Client",
      auditDetails: "Details",
      auditActionView: "viewed",
      auditActionList: "opened the list",
      auditActionCreate: "added",
      auditActionUpdate: "changed",
      auditActionDelete: "deleted",
      auditActionExport: "exported",
      auditActionAnonymize: "anonymized",
      auditActionConsent: "changed consent",
      auditActionImport: "imported",
      auditTargetClient: "card",
      auditTargetClients: "clients",
      auditTargetPhoto: "photo",
      auditTargetNote: "note",
      auditTargetProcedure: "procedure",
      auditTargetBooking: "booking",
      auditTargetPortfolio: "portfolio",
      auditTargetCalendar: "calendar",
      auditTargetAudit: "log",
      auditDeletedClient: "deleted client",
      consentPolicyVersion: "policy version",
      discountPercent: "Discount, %",
      discountManual: "from the card",
      discountVip: "VIP",
      discountBirthday: "birthday",
      byRule: "by rule",
      flagAuto: "Auto (by the rules)",
      flagOn: "Yes",
      flagOff: "No",
      noDiscount: "No discount",
      discountHint: "The largest discount applies — discounts do not add up.",
      blacklist: "Blacklist",
      blacklistSubtitle: "Restricted clients",
      inactive: "Inactive",
      fullName: "Full name",
      middleName: "Father's name",
      firstName: "First name",
      lastName: "Last name",
      phone: "Phone",
      email: "Email",
      comment: "Comment",
      balance: "Balance",
      debt: "Debt",
      paid: "Paid",
      totalDebt: "Total debt",
      debtSettled: "Debt is paid",
      debtSettleConfirm: "Mark the debt of this visit as fully paid?",
      debtHint: "Enter the price and what was paid; the debt is calculated. You can also type it.",
      oldBalance: "Balance (from Excel)",
      visitNotInHistory: "Visit took place, payment not noted yet",
      visitAddPayment: "Note the payment",
      discount: "Discount",
      birthDate: "Birth date",
      address: "Address",
      status: "Status",
      nonVip: "Not VIP",
      notBlacklisted: "Not blacklisted",
      noDebt: "No debt",
      sortBy: "Sort by",
      sortCreatedAt: "Created at",
      sortName: "Name",
      sortLastVisitDate: "Last visit",
      sortBalance: "Debt",
      notes: "Notes",
      lastVisitDate: "Last visit",
      visitsCount: "Visits",
      source: "Source",
      createdAt: "Created at",
      updatedAt: "Updated at",
      searchPlaceholder: "Search by name or phone",
      importFromExcel: "Import from Excel",
      exportExcel: "Export to Excel",
      exportAccess: "Export for Access",
      download: "Download",
      chooseFile: "Choose file",
      preview: "Preview",
      confirmImport: "Confirm import",
      clearClients: "Clear clients",
      selectAll: "Select all",
      deselectAll: "Deselect all",
      deleteSelected: "Delete selected",
      selectedClients: "Selected clients",
      confirmDelete: "Confirm delete",
      cancelDelete: "Cancel",
      yesDelete: "Yes, delete",
      noClientsSelected: "No clients selected",
      deleteConfirmationText: "Are you sure you want to delete the selected clients? This action cannot be undone.",
      deleteSuccess: "Clients deleted successfully",
      deleteError: "Failed to delete clients",
      clientProfile: "Client profile",
      backToClients: "Back to clients",
      overview: "Overview",
      history: "History",
      visits: "Visits",
      procedures: "Procedures",
      preparations: "Preparations",
      bookings: "Bookings",
      addVisit: "Add visit",
      addProcedure: "Add procedure",
      editProcedure: "Edit procedure",
      procedureFromHistory: "from history",
      addBooking: "Add booking",
      addNote: "Add note",
      addPreparation: "Add preparation",
      preparation: "Preparation",
      amount: "Amount",
      unit: "Unit",
      area: "Area",
      price: "Price",
      date: "Date",
      doctorNotes: "Doctor notes",
      procedureSaved: "Procedure saved",
      procedureDeleted: "Procedure deleted",
      recordsPerPage: "Rows per page",
      page: "Page",
      previous: "Previous",
      next: "Next",
      emptyTab: "No data in this section yet",
      editClient: "Edit",
      added: "Added",
      updated: "Updated",
      skipped: "Skipped",
      errors: "Errors",
      phoneRequired: "Phone required",
      invalidPhone: "Invalid phone",
      duplicateClient: "Duplicate client",
      validationStatus: "Validation",
      duplicateStatus: "Duplicate",
      detectedColumns: "Detected columns",
      mappedFields: "Mapped fields",
      firstTwentyRows: "First 20 rows",
      duplicateBehavior: "Duplicate handling",
      updateExisting: "Update existing",
      skipDuplicates: "Skip duplicates",
      totalRows: "Total rows",
      validRows: "Valid rows",
      errorRows: "Rows with errors",
      duplicateRows: "Duplicate rows",
      importSummary: "Import summary",
      noClients: "No clients yet",
      photos: "Photos",
      uploadPhoto: "Upload photo",
      before: "Before",
      after: "After",
      document: "Document",
      other: "Other",
      deletePhoto: "Delete photo",
      invalidFileType: "Invalid file type",
      fileTooLarge: "File too large",
      photoSaved: "Photo saved",
      photoUploaded: "Photo uploaded",
      photoDeleted: "Photo deleted",
      somethingWentWrong: "Something went wrong",
      validPhotoRequired: "Please choose a valid file",
      noPhotos: "No photos yet",
      dropPhoto: "Drop a photo here or choose a file",
      savePhoto: "Save photo",
      fileHelp: "Only .xlsx and .csv files up to 5MB are supported.",
      selectedCountLabel: "Selected clients: {count}",
      exportSectionTitle: "Export / reports",
      exportSectionSubtitle: "Excel workbook and Access-compatible CSV ZIP from current CRM data.",
      crmNotesTitle: "CRM notes",
      crmNotesSubtitle: "Date, author, edit, delete, and important flag.",
      importantFlag: "Important",
      pinNote: "Pin note",
      noServicesFound: "No services found",
      selectService: "Select a service"
    },
    services: {
      title: "Services",
      subtitle: "Manage procedure names, descriptions, categories, prices, duration, and active state.",
      addService: "Add service",
      editService: "Edit service",
      deleteService: "Delete service",
      category: "Category",
      name: "Name",
      description: "Description",
      duration: "Duration",
      price: "Price",
      active: "Active",
      save: "Save service",
      priceAmd: "Price AMD",
      durationMinutes: "Duration minutes",
      cancelEdit: "Cancel",
      nameHint: "One language is enough; the others are filled with the same text.",
      categoriesTitle: "Categories",
      categoriesHint: "Add, edit, delete or reorder, then press “Save categories”.",
      addCategory: "Add category",
      newCategory: "New category",
      saveCategories: "Save categories",
      moveUp: "Up",
      moveDown: "Down",
      servicesInCategory: "treatments",
      search: "Search services",
      allCategories: "All categories",
      moveBeforeDelete: "This category has {count} treatments. Before deleting it, choose where to move them.",
      moveTo: "Move to",
      deleteCategory: "Delete category",
      doneEditing: "Done"
    },
    schedule: {
      title: "Schedule",
      subtitle: "Manage working days, hours, breaks, blocked times, and days off.",
      workingDays: "Working days",
      workingHours: "Working hours",
      breaks: "Breaks",
      blockedTime: "Blocked time",
      dayOff: "Day off",
      addBlockedTime: "Add blocked time",
      start: "Start",
      end: "End",
      reason: "Reason",
      saveWorkingHours: "Save working hours",
      noBreaks: "no breaks"
    },
    portfolio: {
      filtersTitle: "Filters",
      searchCaption: "Search captions",
      category: "Category",
      procedure: "Procedure",
      photoDate: "Date",
      noCategory: "No category",
      notChosen: "Not chosen",
      allCategories: "All categories",
      allProcedures: "All procedures",
      visibility: "On the site",
      visibilityActive: "Shown on the site",
      visibilityHidden: "Hidden",
      dateFrom: "From",
      dateTo: "To",
      needsAttention: "Only those needing attention",
      resetFilters: "Reset filters",
      showingCount: "Showing {shown} of {total}",
      emptyFiltered: "No photos match these filters.",
      bulkTitle: "Add several photos at once",
      bulkHint: "First choose who is in the photos and which procedure, then pick or drop the photos here. The caption is filled with the procedure or category name; you can change it later.",
      bulkChooseFiles: "Choose photos",
      bulkDrop: "or drop the photos here",
      bulkUploading: "Uploading: {done}/{total}…",
      bulkDone: "Photos added: {count}",
      bulkFailed: "Could not upload: {names}",
      bulkSubjectRequired: "First choose who is in the photos",
      showOnSiteNow: "Show on the site right away",
      selectPhoto: "Select photo",
      selectAllShown: "Select shown",
      clearSelection: "Clear selection",
      selectedCount: "Selected: {count}",
      bulkShow: "Show on the site",
      bulkHide: "Hide from the site",
      bulkSetCategory: "Set category",
      bulkDelete: "Delete selected",
      confirmDelete: "Delete this photo from the portfolio?",
      confirmBulkDelete: "Delete the selected photos from the portfolio? Selected: {count}",
      moveUp: "Move earlier",
      moveDown: "Move later",
      moveFirst: "Make first",
      moveLast: "Make last",
      dragHint: "To change the order, drag a card or use the arrows.",
      quickEdit: "Quick edit",
      showOnSite: "Show",
      hideOnSite: "Hide",
      fullEdit: "Full edit",
      cancelEdit: "Cancel editing",
      title: "Portfolio",
      subtitle: "Manage work photos, multilingual captions, order, and visibility.",
      addPhoto: "Add photo",
      editCaption: "Edit caption",
      deletePhoto: "Delete photo",
      changeOrder: "Change order",
      active: "Active",
      imageUrl: "Image URL",
      caption: "Caption",
      subject: "Who is in the photo",
      subjectChoose: "Choose…",
      subjectNoClient: "No client (interior, equipment, the doctor)",
      subjectHint: "A client's photo can be added only with their separate portfolio consent (recorded in the client card). Only such clients are listed.",
      subjectMissing: "Say who is in the photo",
      subjectHidden: "Hidden on the site: the client withdrew consent",
      savePhoto: "Save photo",
      editPhoto: "Edit photo"
    },
    settings: {
      checkOnMap: "Check in Google Maps",
      addressMapHint: "On the site the address opens Google Maps (the Maps app on phones). Check that the map shows the right place. For the map link in messages use {{mapsLink}}.",
      title: "Settings",
      subtitle: "Clinic contacts and connected services.",
      address: "Address",
      phone: "Phone",
      instagram: "Instagram URL",
      telegramChatId: "Telegram Chat ID",
      googleCalendarId: "Google Calendar ID",
      googleCalendarEnabled: "Google Calendar enabled",
      bookingHorizonDays: "Booking horizon days",
      minBookingLeadMinutes: "Minimum booking notice (minutes)",
      saveSettings: "Save settings",
      doctorAbout: "Doctor about text",
      retentionYears: "Keep data of clients without visits for (years)",
      retentionHint: "Clients without visits for longer are marked for review (the Retention period over filter in the list). Nothing is deleted automatically.",
      privacySection: "Personal data",
      backupsEncrypted: "Backups are encrypted (BACKUP_ENCRYPTION_KEY).",
      backupsNotEncrypted: "Warning: BACKUP_ENCRYPTION_KEY is not set, so backups are NOT encrypted. Add it to .env.local.",
      clinicSection: "Clinic",
      clinicSectionHint: "The name, address and links appear on the website, in client messages, in the Telegram bots and in the privacy policy.",
      clinicName: "Clinic name",
      doctorName: "Doctor's name",
      specialization: "Specialization",
      facebook: "Facebook URL",
      clientRulesTitle: "Clients: groups, VIP, blacklist, discounts",
      clientRulesHint: "Groups are computed from visits. A mark the doctor sets by hand always wins.",
      newClientDays: "“New” — created within (days)",
      activeDays: "“Active” — a visit within (days)",
      lostDays: "“Lost” — no visit for more than (days)",
      vipAuto: "VIP automatically by the rule",
      vipMinVisits: "VIP from visits",
      vipMinSpent: "VIP from amount spent, ֏",
      vipDiscountPercent: "VIP discount, %",
      blacklistAuto: "Blacklist automatically by the rule",
      blacklistNoShows: "Blacklist from “no-show” visits",
      birthdayTitle: "Birthday",
      birthdayDiscountPercent: "Birthday discount, %",
      birthdayDiscountDays: "Birthday discount valid for (days)",
      zeroDisables: "0 — not used",
      integrationWarning: "If a service is not connected, it runs in demo mode and nothing is sent."
    },
    sms: {
      typeGroupMessage: "Group message",
      typeScheduleChange: "Booking cancelled (hours changed)",
      typeSmsAutoReply: "SMS auto-reply (booking link)",
      title: "SMS management",
      subtitle: "Scheduled and sent SMS, templates, and manual sending.",
      tabScheduled: "Scheduled SMS",
      tabArchive: "Sent SMS",
      tabTemplates: "Templates",
      tabManual: "Send manually",
      tabSettings: "Settings",
      provider: "Provider",
      autoSend: "Auto-send",
      statusMock: "Demo mode (log only)",
      statusDemo: "Demo mode",
      demoModeNote:
        "Demo mode: no real SMS provider is connected, nothing is sent to clients. Messages are kept in the queue.",
      demoNotSent: "Demo mode: the message was not sent and stays in the queue.",
      statusReal: "Real provider",
      autoSendOn: "Enabled",
      autoSendOff: "Disabled",
      safetyMockNote: "SMS is not connected: messages are only logged, nothing is really sent.",
      safetyRealOffNote:
        "Auto-send is disabled: SMS are created in the queue but not sent.",
      client: "Client",
      phone: "Phone",
      type: "Type",
      message: "Message",
      scheduledAt: "Scheduled at",
      status: "Status",
      sentAt: "Sent at",
      providerColumn: "Provider",
      error: "Error",
      createdAt: "Created at",
      actions: "Actions",
      attempts: "Attempts",
      statusScheduled: "Scheduled",
      statusSent: "Sent",
      statusFailed: "Failed to send",
      statusCancelled: "Cancelled",
      statusSkipped: "Skipped",
      typeConfirmation: "Confirmation",
      typeReminder: "Reminder",
      typeCancelled: "Cancellation",
      typeRescheduled: "Reschedule",
      typeBirthday: "Birthday",
      typeLoyalty: "Loyalty / offer",
      typeCustom: "Custom",
      typeTelegramStartHelp: "Telegram: bot opened without the link",
      templatesHint: "Every message has three languages: the client gets it in the language they booked in. If a language is switched off, the Armenian text is sent.",
      resetTemplate: "Restore the original text",
      smsLength: "SMS length",
      smsParts: "SMS parts",
      templateLanguageHy: "Armenian",
      templateLanguageRu: "Russian",
      templateLanguageEn: "English",
      typePending: "Request received",
      typeRescheduleOffer: "Other times offered",
      typeReplyHint: "Reply hint (SMS)",
      typeAttendanceConfirmed: "Reply to “I'll come”",
      typeAttendanceAskReason: "Reply to “I can't come”",
      typeAttendanceReasonThanks: "Thanks for the reason",
      typeTelegramLinked: "Telegram connected",
      typeMarketingStopped: "Unsubscribed from offers",
      cancelSms: "Cancel SMS",
      resend: "Resend",
      sendNow: "Send now",
      generateReminders: "Check and send now",
      remindersGenerated: "Check finished",
      saved: "Saved",
      manualSubtitle: "Select clients and send birthday/loyalty/custom SMS.",
      filterLabel: "Filter",
      filterAll: "All clients",
      filterVip: "VIP clients",
      filterActive: "Active clients",
      filterSleeping: "Sleeping clients",
      filterNew: "New",
      filterLost: "Lost",
      filterUpcoming: "With upcoming booking",
      filterBirthdayWeek: "Birthday this week",
      filterBirthdayMonth: "Birthday this month",
      chooseType: "Choose type",
      chooseTemplate: "Choose template",
      customMessage: "Custom text",
      customMessageHint: "Use {{clientName}}, {{discount}} variables.",
      discount: "Discount",
      preview: "Preview",
      previewEmpty: "Select a client and template to preview.",
      send: "Send",
      selectedCount: "Selected",
      selectClientsHint: "Select at least one client.",
      confirmTitle: "Confirm sending",
      confirmText:
        "You are about to send SMS to the selected clients. Continue?",
      recipients: "Recipients",
      resultDispatched: "Sent",
      resultScheduled: "Queued",
      resultSkipped: "Skipped",
      resultDuplicates: "Duplicates",
      resultTotal: "Total",
      noRecipients: "No clients selected",
      availableVariables: "Available variables",
      autoSendEnabled: "Auto-send (real provider)",
      autoSendEnabledHint: "For safety, real SMS go out only once an SMS service is connected on the server.",
      reminderEnabled: "Generate reminders",
      reminderOffsets: "When to send the reminder",
      offsetSameDay: "Same day",
      offset1: "1 day before",
      offset2: "2 days before",
      offset3: "3 days before",
      reminderTime: "Time",
      quietHours: "Quiet hours",
      quietHoursHint: "No messages go to clients during these hours; they are sent when the quiet hours end. Replies to a client's own message are the only exception.",
      quietFrom: "From",
      quietTo: "to",
      reminderTimeInQuiet: "The reminder time must not fall into the quiet hours.",
      birthdayAutoEnabled: "Automatic birthday greeting",
      birthdayAutoHint: "On the birthday morning the client gets a greeting with a discount (percent and period: Settings → Clients). The doctor gets the list in Telegram.",
      noScheduled: "No scheduled SMS",
      noLogs: "No sent SMS yet",
      refresh: "Refresh",
      sendNowDisabledNote:
        "Auto-send is disabled: the message stays in the queue.",
      selectAll: "Select all",
      deselectAll: "Deselect all",
      sendDisabledReal:
        "Real provider: auto-send is off, SMS will stay in the queue.",
      senderPhone: "Sender number",
      notConfigured: "not configured"
    },
    channels: {
      title: "Contact channel",
      hint: "Where the client prefers to get reminders",
      column: "Channel",
      filterAll: "All channels",
      saved: "Channel saved",
      statusTitle: "Message channels",
      notConnected: "Not connected — demo mode (log only)",
      connected: "Connected",
      demoExplanation: "Messages are queued in the channel the client chose. Until a channel is connected, nothing is really sent."
    },
    rating: {
      title: "Activity rating",
      subtitle: "Top clients by number of visits and total spent",
      rank: "Rank",
      client: "Client",
      visits: "Visits",
      spent: "Total",
      lastVisit: "Last visit",
      activeBadge: "Active",
      activeHint: "Visited in the last 180 days or has an upcoming booking",
      topHint: "Place in the activity rating",
      empty: "No completed visits yet",
      allClients: "All clients",
      sortVisits: "By number of visits",
      sortSpent: "By total spent",
      segment: "Segment",
      segmentSleeping: "Sleeping",
      segmentLost: "Lost",
      segmentNew: "New"
    },
    status: {
      pending: "Pending",
      confirmed: "Confirmed",
      cancelled: "Cancelled",
      reschedule_requested: "Reschedule requested",
      completed: "Completed",
      no_show: "No-show"
    },
    categories: {
      all: "All",
      consultation: "Consultation",
      fillers: "Fillers",
      lips: "Lips",
      botox: "Botulinum therapy",
      biorevitalization: "Biorevitalization",
      collagen: "Collagen therapy",
      ultraformer: "UltraFormer",
      mesotherapy: "Mesotherapy",
      skincare: "Skin care"
    },
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    login: {
      passwordLabel: "Password",
      submit: "Login",
      hint: "Enter the administrator password.",
      invalidPassword: "Invalid password",
      tooManyAttempts: "Too many login attempts. Try again in 15 minutes.",
      demoHint: "Demo mode, password:"
    },
    groupMessage: {
      open: "Send message",
      title: "Message to the selected clients",
      recipients: "Recipients: {count}",
      byChannel: "Sent automatically by SMS or Telegram: SMS {sms}, Telegram {telegram}. Clients who chose WhatsApp ({whatsapp}) get an SMS (write in WhatsApp by hand with \"Manually in WhatsApp\"). If a client has not opened the Telegram bot, an SMS is sent instead.",
      purpose: "Kind of message",
      purposeOffer: "Offer or news (only those who agreed)",
      purposeInfo: "Important information (everyone, e.g. the clinic is closed)",
      noConsentCount: "No consent to offers (will not receive it): {count}",
      text: "Text",
      textHint: "{{clientName}} is replaced with the client's name.",
      send: "Send",
      sending: "Sending: {done}/{total}…",
      confirm: "Send the message? Recipients: {count}",
      resultTitle: "Result",
      resultSummary: "Sent: {sent}, queued: {queued}, not sent: {notSent}",
      columnClient: "Client",
      columnChannel: "Chosen channel",
      columnResult: "Result",
      status_sent: "Sent",
      status_sent_sms_fallback: "Sent by SMS (channel unavailable)",
      status_queued: "Queued: goes out {time}",
      status_queuedOff: "Queued (auto-send is off)",
      status_retrying: "Failed, will retry",
      status_failed: "Failed",
      status_skipped_no_consent: "Skipped: no consent to offers",
      status_skipped_invalid_phone: "Skipped: invalid phone number",
      status_skipped_archived: "Skipped: archived",
      status_not_found: "Client not found",
      selectAllFiltered: "Select all found ({count})"
    },
    dayPlan: {
      noteAdd: "Private note",
      noteTitleNew: "New private note",
      noteTitleEdit: "Private note",
      noteHint: "Only you see it. Its time is closed for bookings (a whole-day note closes nothing).",
      noteText: "Note",
      noteWholeDay: "For the whole day",
      noteFrom: "From",
      noteTo: "To",
      noteDelete: "Delete note",
      noteDeleteConfirm: "Delete this note?",
      noteSaved: "Note saved",
      noteDeleted: "Note deleted",
      dayHoursOpen: "Day hours",
      dayHoursTitle: "Working hours of the day",
      dayHoursHint: "This changes only this day. The weekly schedule is changed on the Schedule page.",
      weeklyHours: "Weekly schedule: {hours}",
      weeklyOff: "day off",
      modeWorking: "Working day (other hours)",
      modeOff: "Day off",
      specialHours: "Special hours",
      workStart: "Start",
      workEnd: "End",
      breaks: "Breaks",
      addBreak: "Add break",
      removeBreak: "Remove break",
      reason: "Reason (only you see it)",
      resetWeekly: "Back to the weekly schedule",
      save: "Save",
      saved: "Day hours saved",
      changedBadge: "Changed hours",
      offBadge: "Day off",
      affectedTitle: "Some bookings do not fit the new hours",
      affectedHint: "These bookings ({count}) do not fit the new hours. After you confirm, they will be cancelled.",
      notifyClients: "Tell the clients and send them the booking link (in their channel, SMS as fallback)",
      confirmMove: "Confirm and cancel bookings",
      back: "Back",
      resultTitle: "Saved",
      resultMoved: "Bookings cancelled: {count}",
      noBookingLink: "The messages have no booking link because the site address (PUBLIC_SITE_URL) is not set. Clients only see the clinic phone.",
      status_not_notified: "Cancelled, no message sent",
      status_not_cancelled: "Could not cancel",
      columnVisit: "Visit"
    },
    clientsBulk: {
      tabAll: "All",
      tabOnline: "Booked online",
      tabDoctor: "Added by the doctor",
      tabArchive: "Archive",
      tabsLabel: "Where clients came from",
      originOnline: "Online",
      originDoctor: "Doctor",
      archiveHint: "Archived clients are hidden from the lists and get no offers or group messages. They can be restored. A new booking brings the client back automatically.",
      archivedAt: "Archived on {date}",
      remove: "Archive",
      confirmRemove: "Move the selected clients to the archive? Selected: {count}. Nothing is deleted; they can be restored from the “Archive” tab.",
      removed: "Moved to the archive: {count}",
      restore: "Restore",
      restored: "Restored: {count}",
      blacklistAdd: "Add to blacklist",
      blacklistRemove: "Remove from blacklist",
      confirmBlacklist: "Add the selected clients to the blacklist? Selected: {count}",
      blacklisted: "Added to the blacklist: {count}",
      unblacklisted: "Removed from the blacklist: {count}",
      removeInactive: "Archive all inactive",
      confirmRemoveInactive: "Move inactive clients (no visit for more than {days} days and no upcoming booking) to the archive? Clients: {count}. They can be restored from the “Archive” tab.",
      noInactive: "There are no inactive clients",
      deleteForever: "Delete forever"
    },
    errors: {
      category_in_use: "This category still has treatments. Move or delete them first.",
      generic: "Something went wrong. Please try again.",
      photo_consent_required: "The client has not consented to photos. Record it in the client card.",
      portfolio_consent_required: "This client has not consented to the portfolio.",
      portfolio_subject_required: "Say who is in the photo.",
      request_failed: "Request failed.",
      validation_failed: "Some fields are invalid.",
      invalid_time: "Time must be between 00:00 and 23:59.",
      invalid_date: "Invalid date.",
      time_range_invalid: "Start time must be earlier than end time.",
      break_outside_hours: "A break must be within working hours.",
      breaks_overlap: "Breaks must not overlap.",
      date_in_past: "The hours of a past day cannot be changed.",
      duplicate_day: "The same day of the week is listed twice.",
      blocked_times_overlap: "Blocked times on the same date overlap.",
      unauthorized: "Please sign in again.",
      invalid_phone: "Invalid phone number.",
      client_phone_exists: "A client with this phone number already exists.",
      client_not_found: "Client not found.",
      booking_not_found: "Booking not found.",
      note_not_found: "Note not found.",
      google_event_not_found: "Event not found: reload the page.",
      google_change_failed: "Google Calendar did not accept the change. Try again or change it in Google Calendar.",
      photo_not_found: "Photo not found.",
      template_not_found: "Template not found.",
      invalid_services: "Selected services are invalid.",
      slot_unavailable: "The selected time is no longer available.",
      slot_taken: "This time is already taken. Choose another one.",
      personal_event_time: "You have a personal event at this time. Choose another time or move the event.",
      booking_status_conflict: "This action isn't allowed for the booking's current status.",
      reschedule_option_not_found: "This option is out of date. Open the list of times again.",
      booking_not_owned_by_client: "This booking doesn't belong to this client.",
      invalid_file_type: "This file type isn't allowed.",
      file_too_large: "The file is too large.",
      instagram_key_rejected: "Instagram did not accept the key. Check that it was copied whole.",
      instagram_unavailable: "Instagram is not answering now. Try a little later.",
      file_required: "Please choose a file.",
      unsupported_file: "Only .xlsx and .csv files are supported.",
      rows_required: "There is no data to import.",
      import_file_empty: "The import file is empty.",
      booking_id_required: "Booking ID is required.",
      unsupported_action: "Unknown action.",
      service_id_required: "Service ID is required.",
      service_in_use: "This service cannot be deleted: it is part of upcoming bookings. Cancel or move them, or simply deactivate the service.",
      confirmation_required: "Confirmation text is required.",
      client_ids_required: "Please select clients.",
      date_range_required: "A valid date range is required.",
      unsupported_export_format: "Export format is not supported.",
      client_id_required: "Client ID is required.",
      storage_corrupted: "The data file is damaged. Nothing was deleted. Ask the administrator to restore it from a backup.",
      reminder_time_in_quiet: "The reminder time must not fall into the quiet hours.",
      client_rules_invalid: "The “lost” threshold must be larger than the “active” one.",
      booking_not_started: "The visit has not started yet; a no-show can only be marked after it starts."
    }
  }
};

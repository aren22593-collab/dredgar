export type Language = "hy" | "ru" | "en";

export const defaultLanguage: Language = "hy";

export const languageOptions: Array<{ code: Language; label: string; shortLabel: string }> = [
  { code: "hy", label: "Հայերեն", shortLabel: "Հայ" },
  { code: "ru", label: "Русский", shortLabel: "Рус" },
  { code: "en", label: "English", shortLabel: "Eng" }
];

export const categoryKeys = [
  "all",
  "consultation",
  "fillers",
  "lips",
  "botox",
  "biorevitalization",
  "collagen",
  "ultraformer",
  "mesotherapy",
  "skincare"
] as const;

export type CategoryKey = (typeof categoryKeys)[number];

export const translations = {
  hy: {
    common: {
      book: "Գրանցվել",
      aboutMe: "Իմ մասին",
      works: "Աշխատանքներ",
      blog: "Բլոգ",
      home: "Գլխավոր էջ",
      contact: "Կապ",
      instagram: "Instagram",
      call: "Զանգահարել",
      select: "Ընտրել",
      selected: "Ընտրված է",
      remove: "Հեռացնել",
      amd: "AMD",
      minutes: "րոպե",
      total: "Ընդամենը",
      duration: "Տևողություն",
      price: "Արժեք"
    },
    hero: {
      bio:
        "Էսթետիկ բժշկություն՝ նուրբ մոտեցմամբ, բժշկական ճշգրտությամբ և բնական արդյունքի հանդեպ բարձր պահանջով։",
      addressLabel: "Հասցե"
    },
    about: {
      title: "Բժշկի մասին",
      lead:
        "Բժիշկը համադրում է բժշկական փորձը, ժամանակակից կոսմետոլոգիական տեխնոլոգիաները և անհատական խորհրդատվությունը՝ յուրաքանչյուր այցը դարձնելով վստահելի, հանգիստ և պրեմիում փորձառություն։",
      body:
        "Բուժման պլանը կազմվում է անհատական գնահատումից հետո՝ հաշվի առնելով մաշկի վիճակը, դեմքի համամասնությունները և բնական արդյունքը պահպանելու սկզբունքը։",
      note:
        "Բնականություն, անվտանգություն և չափի զգացում՝ յուրաքանչյուր միջամտության հիմքում։",
      stats: [
        "15+ տարի փորձ",
        "3000+ գոհ այցելուներ",
        "Անհատական մոտեցում",
        "Պրեմիում դասի խնամք"
      ]
    },
    blog: {
      title: "Բլոգ",
      subtitle: "Բժշկի գրառումները՝ խնամքի, պրոցեդուրաների և գեղեցկության մասին",
      empty: "Գրառումներ դեռ չկան։",
      readMore: "Կարդալ",
      backToBlog: "Բոլոր գրառումները",
      notFound: "Գրառումը չի գտնվել։"
    },
    portfolio: {
      title: "Աշխատանքներ",
      subtitle: "Բժշկի կատարած աշխատանքները",
      close: "Փակել",
      search: "Որոնել աշխատանքներում",
      openSearch: "Որոնում",
      nothingFound: "Ոչինչ չի գտնվել։"
    },
    services: {
      title: "Ծառայություններ",
      subtitle:
        "Ընտրեք մեկ կամ մի քանի պրոցեդուրա, իսկ համակարգը կհաշվի ընդհանուր տևողությունն ու արժեքը։",
      selectedTitle: "Ընտրված պրոցեդուրաներ",
      emptySelection: "Դեռ ընտրված պրոցեդուրա չկա։",
      findSlots: "Գտնել հասանելի ժամեր",
      findingSlots: "Փնտրում ենք հասանելի ժամեր...",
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
      }
    },
    booking: {
      title: "Գրանցում",
      subtitle:
        "Ընտրեք հասանելի ժամը, լրացրեք տվյալները, և հայտը կուղարկվի բժշկին հաստատման։",
      serviceStep: "Քայլ 1. Ընտրեք ծառայություն",
      dateStep: "Քայլ 2. Ընտրեք օր",
      timeStep: "Քայլ 3. Ընտրեք ժամ",
      contactStep: "Քայլ 4. Կոնտակտային տվյալներ",
      contactStepHint: "Լրացրեք տվյալները, որպեսզի բժիշկը հաստատի այցը։",
      dateStepHint: "Ընտրեք օր առաջիկա հասանելի ժամանակահատվածից։",
      selectServicesFirst: "Նախ ընտրեք մեկ կամ մի քանի ծառայություն։",
      selectDateFirst: "Ընտրեք օր՝ հասանելի ժամերը տեսնելու համար։",
      noSlotsForDate:
        "Այս օրվա համար հասանելի ժամեր չկան։ Խնդրում ենք ընտրել այլ օր։",
      dayOff: "Հանգստյան օր",
      notSelected: "Դեռ ընտրված չէ",
      availableTimes: "Հասանելի ժամեր",
      findFirst:
        "Նախ ընտրեք պրոցեդուրաները և սեղմեք «Գտնել հասանելի ժամեր»։",
      noSlots:
        "Այս պահին հասանելի ժամեր չկան։ Խնդրում ենք փորձել այլ օր կամ կապ հաստատել մեզ հետ։",
      selectedSlot: "Ընտրված ժամ",
      firstName: "Անուն",
      lastName: "Ազգանուն",
      phone: "Հեռախոս",
      comment: "Մեկնաբանություն",
      firstNamePlaceholder: "Օրինակ՝ Անի",
      lastNamePlaceholder: "Օրինակ՝ Մանուկյան",
      phonePlaceholder: "+374 XX XXX XXX",
      commentPlaceholder:
        "Ցանկության դեպքում նշեք հարցը կամ նախընտրությունը",
      submit: "Ուղարկել հայտը",
      loading: "Ուղարկվում է...",
      success:
        "Ձեր հայտը հաջողությամբ ուղարկվել է և սպասում է բժշկի հաստատմանը։",
      error:
        "Չհաջողվեց ուղարկել հայտը։ Խնդրում ենք փորձել կրկին կամ զանգահարել։",
      slotTaken: "Այս ժամն արդեն զբաղեցրել են, ընտրեք այլ ժամ։",
      tooManyRequests: "Չափազանց շատ հարցումներ։ Խնդրում ենք փորձել մի քանի րոպեից կամ զանգահարել։",
      channelLabel: "Որտե՞ղ եք նախընտրում ստանալ հիշեցումները",
      channelHint: "Ընտրեք, թե որտեղ ձեզ համար հարմար է ստանալ հաստատումն ու հիշեցումները։",
      telegramLinkSentBySms: "Եթե Telegram-ը դեռ միացված չէ, միացման հղումը կստանաք SMS-ով Ձեր հեռախոսահամարին։",
      consentLabel: "Համաձայն եմ իմ անձնական տվյալների, այդ թվում՝ առողջության մասին տվյալների մշակմանը՝ համաձայն",
      consentLink: "գաղտնիության քաղաքականության",
      marketingConsentLabel: "Համաձայն եմ ստանալ շնորհավորանքներ և հատուկ առաջարկներ (կարող եք հրաժարվել ցանկացած պահի՝ գրելով STOP)",
      consentRequired: "Գրանցվելու համար անհրաժեշտ է համաձայնություն տալ տվյալների մշակմանը։"
    },
    footer: {
      subtitle: "Պրեմիում բժշկական էսթետիկա",
      rights: "Բոլոր իրավունքները պաշտպանված են։",
      privacy: "Գաղտնիության քաղաքականություն",
      openMap: "Բացել Google Maps-ում"
    },
    sticky: {
      label: "Գրանցվել"
    },
    wizard: {
      title: "Գրանցում",
      step: "Քայլ",
      of: "/",
      steps: ["Օր", "Ընթացակարգեր", "Ժամ", "Տվյալներ"],
      next: "Շարունակել",
      back: "Հետ",
      dayTitle: "Ո՞ր օրն է Ձեզ հարմար",
      dayHint: "Ընտրեք նախընտրելի օրը։ Կետի գույնը ցույց է տալիս, թե որքան ազատ է օրը։",
      anyDay: "Օրը կարևոր չէ",
      legendFree: "Ազատ",
      legendFew: "Քիչ տեղ",
      legendFull: "Զբաղված",
      legendOff: "Հանգստյան",
      servicesTitle: "Ընտրեք ընթացակարգերը",
      servicesHint: "Կարող եք ընտրել մեկ կամ մի քանիսը։",
      search: "Որոնել ընթացակարգ",
      nothingFound: "Ոչինչ չի գտնվել։",
      yourChoice: "Ձեր ընտրությունը",
      change: "Փոխել",
      preferredDay: "Նախընտրելի օր",
      timeTitle: "Ընտրեք ժամը",
      partOfDayLabel: "Ե՞րբ է Ձեզ հարմար",
      partsOfDay: { any: "Ցանկացած", morning: "Առավոտ", afternoon: "Ցերեկ", evening: "Երեկո" },
      suggestionsTitle: "Առաջարկվող ժամեր",
      suggestionsHint: "Ծրագիրն ընտրել է Ձեզ և բժշկին հարմար ժամերը։",
      reasons: { preferredDay: "Ձեր ընտրած օրը", soonest: "Ամենամոտը", convenient: "Հարմար" },
      calendarTitle: "Կամ ընտրեք օրը օրացույցում",
      timesFor: "Ազատ ժամեր",
      noTimesThatDay: "Այս օրը ազատ ժամ չկա։ Ընտրեք նշված օրերից մեկը։",
      preferredBusy: "Ձեր ընտրած օրը ազատ ժամ չկա. ահա մոտակա հարմար օրերը։",
      noTimesAtAll: "Առաջիկայում ազատ ժամեր չկան։ Խնդրում ենք զանգահարել։",
      loading: "Փնտրում ենք ազատ ժամեր...",
      detailsTitle: "Ձեր տվյալները",
      visit: "Ձեր այցը",
      successTitle: "Շնորհակալություն",
      toHome: "Գլխավոր էջ",
      again: "Նոր գրանցում"
    }
  },
  ru: {
    common: {
      book: "Записаться",
      aboutMe: "Обо мне",
      works: "Работы",
      blog: "Блог",
      home: "Главная",
      contact: "Связь",
      instagram: "Instagram",
      call: "Позвонить",
      select: "Выбрать",
      selected: "Выбрано",
      remove: "Убрать",
      amd: "AMD",
      minutes: "мин",
      total: "Итого",
      duration: "Длительность",
      price: "Стоимость"
    },
    hero: {
      bio:
        "Эстетическая медицина с деликатным подходом, медицинской точностью и фокусом на естественный результат.",
      addressLabel: "Адрес"
    },
    about: {
      title: "О враче",
      lead:
        "Врач сочетает медицинский опыт, современные косметологические технологии и персональную консультацию, чтобы каждый визит был спокойным, доверительным и премиальным.",
      body:
        "План процедур подбирается после индивидуальной оценки с учетом состояния кожи, пропорций лица и принципа естественного результата.",
      note: "Естественность, безопасность и чувство меры лежат в основе каждой процедуры.",
      stats: [
        "15+ лет опыта",
        "3000+ довольных пациентов",
        "Индивидуальный подход",
        "Уход премиум-класса"
      ]
    },
    blog: {
      title: "Блог",
      subtitle: "Заметки врача об уходе, процедурах и красоте",
      empty: "Записей пока нет.",
      readMore: "Читать",
      backToBlog: "Все записи",
      notFound: "Запись не найдена."
    },
    portfolio: {
      title: "Работы",
      subtitle: "Работы врача",
      close: "Закрыть",
      search: "Поиск по работам",
      openSearch: "Поиск",
      nothingFound: "Ничего не найдено."
    },
    services: {
      title: "Услуги",
      subtitle:
        "Выберите одну или несколько процедур, а система рассчитает общую длительность и стоимость.",
      selectedTitle: "Выбранные процедуры",
      emptySelection: "Пока нет выбранных процедур.",
      findSlots: "Найти доступное время",
      findingSlots: "Ищем доступное время...",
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
      }
    },
    booking: {
      title: "Заявка",
      subtitle:
        "Выберите доступное время, заполните данные, и заявка уйдет врачу на подтверждение.",
      serviceStep: "Шаг 1. Выберите услугу",
      dateStep: "Шаг 2. Выберите дату",
      timeStep: "Шаг 3. Выберите время",
      contactStep: "Шаг 4. Контактные данные",
      contactStepHint: "Заполните данные, чтобы врач подтвердил визит.",
      dateStepHint: "Выберите день из ближайшего периода записи.",
      selectServicesFirst: "Сначала выберите одну или несколько процедур.",
      selectDateFirst: "Выберите дату, чтобы увидеть доступное время.",
      noSlotsForDate:
        "На выбранный день свободного времени нет. Пожалуйста, выберите другую дату.",
      dayOff: "Выходной",
      notSelected: "Пока не выбрано",
      availableTimes: "Доступное время",
      findFirst: "Сначала выберите процедуры и нажмите «Найти доступное время».",
      noSlots:
        "Сейчас нет доступного времени. Пожалуйста, попробуйте другой день или свяжитесь с нами.",
      selectedSlot: "Выбранное время",
      firstName: "Имя",
      lastName: "Фамилия",
      phone: "Телефон",
      comment: "Комментарий",
      firstNamePlaceholder: "Например, Анна",
      lastNamePlaceholder: "Например, Манукян",
      phonePlaceholder: "+374 XX XXX XXX",
      commentPlaceholder: "При желании укажите вопрос или пожелание",
      submit: "Отправить заявку",
      loading: "Отправляем...",
      success: "Ваша заявка отправлена и ожидает подтверждения врача.",
      error:
        "Не удалось отправить заявку. Пожалуйста, попробуйте снова или позвоните.",
      slotTaken: "Это время только что заняли, выберите другое.",
      tooManyRequests: "Слишком много запросов. Попробуйте через несколько минут или позвоните.",
      channelLabel: "Куда вам удобнее получать напоминания?",
      channelHint: "Выберите, куда присылать подтверждение и напоминания о визите.",
      telegramLinkSentBySms: "Если Telegram ещё не подключён, ссылка для подключения придёт по SMS на ваш номер.",
      consentLabel: "Я согласен(на) на обработку моих персональных данных, включая данные о здоровье, в соответствии с",
      consentLink: "политикой конфиденциальности",
      marketingConsentLabel: "Хочу получать поздравления и специальные предложения (отписаться можно в любой момент, написав STOP)",
      consentRequired: "Чтобы записаться, нужно согласие на обработку данных."
    },
    footer: {
      subtitle: "Премиальная медицинская эстетика",
      rights: "Все права защищены.",
      privacy: "Политика конфиденциальности",
      openMap: "Открыть в Google Maps"
    },
    sticky: {
      label: "Записаться"
    },
    wizard: {
      title: "Запись",
      step: "Шаг",
      of: "из",
      steps: ["День", "Процедуры", "Время", "Данные"],
      next: "Продолжить",
      back: "Назад",
      dayTitle: "Какой день вам удобен?",
      dayHint: "Выберите желаемый день. Цвет точки показывает, насколько день свободен.",
      anyDay: "День не важен",
      legendFree: "Свободно",
      legendFew: "Мало мест",
      legendFull: "Занято",
      legendOff: "Выходной",
      servicesTitle: "Выберите процедуры",
      servicesHint: "Можно выбрать одну или несколько.",
      search: "Найти процедуру",
      nothingFound: "Ничего не найдено.",
      yourChoice: "Ваш выбор",
      change: "Изменить",
      preferredDay: "Желаемый день",
      timeTitle: "Выберите время",
      partOfDayLabel: "Когда вам удобно?",
      partsOfDay: { any: "Любое", morning: "Утро", afternoon: "День", evening: "Вечер" },
      suggestionsTitle: "Рекомендуемое время",
      suggestionsHint: "Программа подобрала время, удобное вам и врачу.",
      reasons: { preferredDay: "Ваш день", soonest: "Ближайшее", convenient: "Удобно" },
      calendarTitle: "Или выберите день в календаре",
      timesFor: "Свободное время",
      noTimesThatDay: "В этот день нет свободного времени. Выберите один из отмеченных дней.",
      preferredBusy: "В выбранный день нет свободного времени — вот ближайшие удобные дни.",
      noTimesAtAll: "В ближайшее время свободных мест нет. Пожалуйста, позвоните.",
      loading: "Ищем свободное время...",
      detailsTitle: "Ваши данные",
      visit: "Ваш визит",
      successTitle: "Спасибо",
      toHome: "На главную",
      again: "Новая запись"
    }
  },
  en: {
    common: {
      book: "Book now",
      aboutMe: "About me",
      works: "My work",
      blog: "Blog",
      home: "Home",
      contact: "Contact",
      instagram: "Instagram",
      call: "Call",
      select: "Select",
      selected: "Selected",
      remove: "Remove",
      amd: "AMD",
      minutes: "min",
      total: "Total",
      duration: "Duration",
      price: "Price"
    },
    hero: {
      bio:
        "A refined medical aesthetic approach with clinical precision, calm confidence, and a natural-result philosophy.",
      addressLabel: "Address"
    },
    about: {
      title: "About Doctor",
      lead:
        "The doctor combines medical experience, modern aesthetic technologies, and individual consultation to make every visit calm, trusted, and premium.",
      body:
        "The procedure plan is built after an individual assessment, considering skin condition, facial proportions, and a natural-result principle.",
      note: "Natural balance, safety, and proportion guide every treatment.",
      stats: [
        "15+ years experience",
        "3000+ happy patients",
        "Personal approach",
        "Premium class care"
      ]
    },
    blog: {
      title: "Blog",
      subtitle: "The doctor's notes on care, treatments and beauty",
      empty: "No posts yet.",
      readMore: "Read",
      backToBlog: "All posts",
      notFound: "Post not found."
    },
    portfolio: {
      title: "Works",
      subtitle: "The doctor's work",
      close: "Close",
      search: "Search the works",
      openSearch: "Search",
      nothingFound: "Nothing found."
    },
    services: {
      title: "Services",
      subtitle:
        "Choose one or more procedures, and the system will calculate total duration and price.",
      selectedTitle: "Selected procedures",
      emptySelection: "No procedures selected yet.",
      findSlots: "Find available times",
      findingSlots: "Finding available times...",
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
      }
    },
    booking: {
      title: "Booking request",
      subtitle:
        "Choose an available time, fill in your details, and the request will be sent for doctor confirmation.",
      serviceStep: "Step 1. Select service",
      dateStep: "Step 2. Select date",
      timeStep: "Step 3. Select time",
      contactStep: "Step 4. Contact details",
      contactStepHint: "Fill in your details so the doctor can confirm the visit.",
      dateStepHint: "Choose a day from the upcoming booking period.",
      selectServicesFirst: "Select one or more procedures first.",
      selectDateFirst: "Select a date to see available times.",
      noSlotsForDate:
        "No available times for this date. Please choose another day.",
      dayOff: "Day off",
      notSelected: "Not selected yet",
      availableTimes: "Available times",
      findFirst: "First choose procedures and tap \"Find available times\".",
      noSlots:
        "No available times right now. Please try another day or contact us.",
      selectedSlot: "Selected time",
      firstName: "First name",
      lastName: "Last name",
      phone: "Phone",
      comment: "Comment",
      firstNamePlaceholder: "For example, Ani",
      lastNamePlaceholder: "For example, Manukyan",
      phonePlaceholder: "+374 XX XXX XXX",
      commentPlaceholder: "Optionally add your question or preference",
      submit: "Send request",
      loading: "Sending...",
      success: "Your request has been sent and is waiting for doctor confirmation.",
      error: "Could not send the request. Please try again or call.",
      slotTaken: "This time was just taken, please choose another one.",
      tooManyRequests: "Too many requests. Please try again in a few minutes or call us.",
      channelLabel: "Where would you like to get reminders?",
      channelHint: "Choose where we send the confirmation and visit reminders.",
      telegramLinkSentBySms: "If Telegram is not connected yet, we'll send you a link to connect it by SMS.",
      consentLabel: "I agree to the processing of my personal data, including health data, under the",
      consentLink: "privacy policy",
      marketingConsentLabel: "I'd like to get greetings and special offers (you can opt out at any time by writing STOP)",
      consentRequired: "To book, please agree to the processing of your data."
    },
    footer: {
      subtitle: "Premium medical aesthetics",
      rights: "All rights reserved.",
      privacy: "Privacy policy",
      openMap: "Open in Google Maps"
    },
    sticky: {
      label: "Book now"
    },
    wizard: {
      title: "Booking",
      step: "Step",
      of: "of",
      steps: ["Day", "Treatments", "Time", "Details"],
      next: "Continue",
      back: "Back",
      dayTitle: "Which day suits you?",
      dayHint: "Pick the day you prefer. The dot colour shows how free the day is.",
      anyDay: "Any day",
      legendFree: "Free",
      legendFew: "Few left",
      legendFull: "Booked",
      legendOff: "Day off",
      servicesTitle: "Choose treatments",
      servicesHint: "You can choose one or several.",
      search: "Search treatments",
      nothingFound: "Nothing found.",
      yourChoice: "Your choice",
      change: "Change",
      preferredDay: "Preferred day",
      timeTitle: "Choose a time",
      partOfDayLabel: "When suits you?",
      partsOfDay: { any: "Any time", morning: "Morning", afternoon: "Afternoon", evening: "Evening" },
      suggestionsTitle: "Suggested times",
      suggestionsHint: "Picked to suit both you and the doctor.",
      reasons: { preferredDay: "Your day", soonest: "Soonest", convenient: "Convenient" },
      calendarTitle: "Or pick a day in the calendar",
      timesFor: "Free times",
      noTimesThatDay: "No free time on this day. Choose one of the marked days.",
      preferredBusy: "Your day is fully booked — here are the nearest convenient days.",
      noTimesAtAll: "No free times soon. Please call us.",
      loading: "Looking for free times...",
      detailsTitle: "Your details",
      visit: "Your visit",
      successTitle: "Thank you",
      toHome: "Home page",
      again: "New booking"
    }
  }
} as const;

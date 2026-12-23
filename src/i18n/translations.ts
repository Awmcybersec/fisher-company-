import type {
  AccountStatus,
  DeliveryOption,
  FishCategory,
  Language,
  ListingStatus,
  OrderStatus,
  PaymentStatus,
  QualityGrade,
  RequestStatus,
  UserRole,
} from '../types';

export const SOMALI_PORTS = [
  'Mogadishu',
  'Berbera',
  'Bosaso',
  'Kismayo',
  'Hobyo',
  'Marka',
  'Barawe',
  'Eyl',
  'Las Qoray',
] as const;

export const FISH_SPECIES_OPTIONS = [
  'Yellowfin Tuna',
  'Kingfish (Spanish Mackerel)',
  'Red Snapper',
  'Spiny Rock Lobster',
  'Jumbo Tiger Prawns',
  'Grouper (Hamour)',
  'Skipjack Tuna',
  'Emperor Fish',
  'Barracuda',
  'Dried Shark / Salted Fillet',
] as const;

export const BRAND_LOGO_PATH = '/assets/aistudio/AI_Fisheries_Marketplace_Logo_bdefab7d.png';
export const HERO_COAST_IMAGE = '/src/assets/images/somali_coast_hero_1798033589355.jpg';

const DICT = {
  so: {
    appName: 'AI Fisheries',
    appFull: 'AI Fisheries Sales & Buyer Matching',
    tagline: 'Isku xir • Ganacso • Kori',
    demoDataLabel: 'Xog tijaabo ah',
    verifiedDataLabel: 'Xog la xaqiijiyay',
    aiGeneratedLabel: 'Falanqayn AI',
    localPrototypeNotice:
      'Nooca tijaabada keydka browser-ka: akoonnada, xayeysiisyada, dalabyada, iyo xaqiijinta gacanta ee EVC Plus waxaa lagu keydiyaa qalabkan kaliya. Weligaa ha gelin EVC PIN, OTP, ama password.',

    // Nav
    navHome: 'Bogga Hore',
    navMarket: 'Suuqa',
    navCart: 'Gaariga',
    navMatch: 'AI Iswaafajin',
    navOrders: 'Dalabyada',
    navDashboard: 'Xafiiska',
    navMessages: 'Fariimo',
    navRequests: 'Codsi',
    navAlerts: 'Ogeysiis',
    navProfile: 'Xogtayda',
    navAnalytics: 'Tirakoob',
    navSettings: 'Dejin',
    navAddListing: 'Soo Geli Kalluun',
    navAdmin: 'Maamulka',
    navVerifyPayments: 'Xaqiiji Lacag',
    navPaymentHistory: 'Taariikhda Lacag',
    navPaymentSettings: 'Dejinta EVC',

    // 6 Roles
    role_fisherman: 'Kalluumeysato',
    role_supplier: 'Qeybiye Kalluun',
    role_trader: 'Ganacsade Badda',
    role_buyer: 'Iibsade',
    role_restaurant_hotel: 'Makhaayad / Hoteel',
    role_admin: 'Maamule',

    // Account Status
    as_active: 'Firfircoon',
    as_pending_verification: 'Sugaya Xaqiijin',
    as_suspended: 'La Hakiyay',

    // Categories
    cat_all: 'Dhammaan',
    cat_pelagic: 'Kalluunka Badda Sare',
    cat_reef: 'Kalluunka Dhagaxa',
    cat_crustacean: 'Argoosto & Shrimp',
    cat_shellfish: 'Qolof-badeed',
    cat_dried: 'Kalluun Qallalan',

    // Quality & Delivery
    qual_export_grade: 'Heerka Dhoofinta',
    qual_fresh_daily: 'Cusub Maalinle ah',
    qual_standard: 'Heerka Suuqa',
    qual_frozen: 'Barafaysan',
    del_pickup: 'Dekedda Ka Qaado',
    del_local_delivery: 'Gaarsiin Gudaha ah',
    del_cold_chain: 'Gaadiid Qabow',

    // Listing Status
    ls_available: 'Diyaar',
    ls_low_stock: 'Gabaabsi',
    ls_sold_out: 'Dhamaaday',
    ls_paused: 'La Hakiyay',
    ls_flagged: 'La Calaamadeeyay',

    // 10 Order Statuses
    os_pending: 'Sugaya',
    os_accepted: 'La Aqbalay',
    os_rejected: 'La Diiday',
    os_awaiting_payment: 'Sugaya Lacag-bixin',
    os_payment_submitted: 'Lacag La Soo Diray',
    os_payment_verified: 'Lacag La Xaqiijiyay',
    os_processing: 'Diyaarinaya',
    os_ready_for_delivery: 'Diyaar u ah Gaarsiin',
    os_completed: 'Dhamaaday',
    os_cancelled: 'La Baajiyay',

    // 6 Payment Statuses
    ps_unpaid: 'Aan La Bixin',
    ps_payment_submitted: 'Lacag La Soo Diray',
    ps_under_verification: 'Baaris Ayaa Socota',
    ps_verified: 'La Xaqiijiyay',
    ps_rejected: 'La Diiday',
    ps_refunded: 'La Soo Celiyay',

    rs_open: 'Furan',
    rs_matched: 'La Iswaafajiyay',
    rs_fulfilled: 'La Fuliyay',
    rs_closed: 'Xiran',

    // Actions
    back: 'Dib',
    save: 'Keydi',
    cancel: 'Jooji',
    edit: 'Wax Ka Bedel',
    delete: 'Tirtir',
    search: 'Raadi',
    reset: 'Dib u celi',
    viewAll: 'Arag dhammaan',
    continueBtn: 'Sii wad',
    skip: 'Ka bood',
    getStarted: 'Bilow',
    signIn: 'Gal',
    signOut: 'Ka bax',
    register: 'Samee Akoon',
    submit: 'Dir',
    close: 'Xir',
    send: 'Dir',
    accept: 'Aqbal',
    reject: 'Diid',
    copy: 'Koobi',
    copied: 'La koobiyay',
    markRead: 'Dhammaan akhri',
    installApp: 'Ku rakib App-ka',
    offlineBanner: 'Khad la’aan — xogta keydsan ayaa la isticmaalayaa.',
    perKg: '/kg',
    kgUnit: 'kg',

    // Pricing & Cart
    currencyLabel: 'Lacagta',
    minOrderQtyLabel: 'Ugu yaraan dalab (kg)',
    deliveryFeeLabel: 'Khidmada gaarsiinta',
    subtotalLabel: 'Wadarta hoose',
    totalPayableLabel: 'Lacagta kama dambaysta ah',
    addToCart: 'Ku dar Gaariga',
    viewCart: 'Arag Gaariga',
    proceedCheckout: 'U gudub Checkout',
    placeOrder: 'Dir Dalabka & Bixi EVC',
    emptyCartTitle: 'Gaarigaagu waa madhan yahay',
    emptyCartBody: 'Ka soo dooro kalluun cusub suuqa si aad dalab u samayso.',

    // EVC Plus Payment
    evcTitle: 'Tilmaamaha Lacag-bixinta EVC Plus',
    evcSecurityBanner:
      'DIGNIIN AMNI: Weligaa ha u dirin EVC PIN, OTP, ama furaha sirta ah qofna ama app-kan. Lacagta waxaa lagu xaqiijiyaa gacanta maamulka ka dib marka la hubiyo tixraaca.',
    evcReceivingNumberLabel: 'Lambarka EVC Plus ee Ganacsiga',
    evcBusinessNameLabel: 'Magaca Ganacsiga',
    evcOrderRefLabel: 'Tixraaca Dalabka',
    evcExactAmountLabel: 'Lacagta Saxda ah ee la Bixinayo',
    evcProceedSubmit: 'Waan diray lacagta — Soo gudbi Xogta',
    submitPaymentTitle: 'Soo Gudbi Xogta EVC Plus',
    evcSenderPhoneLabel: 'Lambarka EVC ee lacagta diray',
    txRefLabel: 'Transaction ID / Tixraaca lacag-bixinta',
    amountSentLabel: 'Lacagta la diray',
    paymentDateTimeLabel: 'Taariikhda iyo waqtiga lacag-bixinta',
    receiptUploadLabel: 'Rasiidka / Screenshot (Ikhtiyaari)',
    paymentStatusTitle: 'Xaaladda Lacag-bixinta',
    verificationMethodManual: 'Xaqiijinta Gacanta Maamulka (EVC Plus API lama xirin)',
    duplicateTxError: 'Tixraacan lacag-bixinta (Transaction ID) horay ayaa loo diiwaangeliyay. Fadlan geli tixraac sax ah oo cusub.',
    verifyBtn: 'Xaqiiji Lacagta',
    underReviewBtn: 'U calaamadee Baaris',
    rejectPaymentBtn: 'Diid Lacagta',
    refundBtn: 'Soo celi (Refund)',
    adminNoteLabel: 'Qoraalka xaqiijinta maamulka (waa khasab)',
    auditLogTitle: 'Diiwaanka Baaritaanka Maamulka (Audit Log)',
    sosRateLabel: 'Qiimaha bedelka 1 USD = ? SOS',
    paymentSettingsTitle: 'Dejinta Lacag-bixinta Ganacsiga (EVC Plus)',
    evcInstructionsEnLabel: 'Tilmaamaha Ingiriisi',
    evcInstructionsSoLabel: 'Tilmaamaha Soomaali',

    // Onboarding
    ob1Title: 'Toos Xeebaha Soomaaliya ilaa Iibsadayaasha',
    ob1Body:
      'Isku xir kalluumeysatada, qeybiyayaasha, ganacsatada badda, makhaayadaha, iyo hoteelada Muqdisho, Berbera, Boosaaso, Kismaayo, iyo Hobyo.',
    ob2Title: 'Qiimeyn USD / SOS iyo Lacag-bixin EVC Plus Ammaan ah',
    ob2Body:
      'Xisaabinta tooska ah ee kiilooyinka, khidmada gaarsiinta, iyo habraaca xaqiijinta gacanta ee EVC Plus oo leh diiwaan baaritaan maamul.',
    ob3Title: 'Iswaafajinta AI ee Xogta Dhabta ah',
    ob3Body:
      'Hel talooyin iibsadayaal iyo iibiyayaal ku salaysan nooca kalluunka, qiimaha, tirada, iyo dhowaanshaha dekedda.',

    // Auth
    welcomeBack: 'Ku soo dhowow mar kale',
    signInSubtitle: 'Ku gal lambarka telefoonka ama emailkaaga.',
    emailOrPhoneLabel: 'Telefoon ama Email',
    passwordLabel: 'Furaha sirta ah',
    forgotPassword: 'Ma ilowday furaha?',
    resetPasswordTitle: 'Soo Celi Furaha',
    resetPasswordNote:
      'Tijaabo gudaha ah: xaqiiji telefoonkaaga/emailka si aad u dejiso fure cusub.',
    newPasswordLabel: 'Fure cusub',
    quickDemoTitle: 'Akoonno tijaabo ah (dhammaan 6 door)',
    chooseRoleTitle: 'Dooro nooca akoonkaaga',
    chooseRoleSubtitle: 'Xafiiskaaga iyo oggolaanshahaagu waxay ku xiran yihiin doorkaaga.',
    verifyAccountTitle: 'Xaqiiji Akoonka',
    fullNameLabel: 'Magaca oo buuxa',
    businessNameLabel: 'Magaca ganacsiga / doonta',
    phoneLabel: 'Lambarka telefoonka',
    locationLabel: 'Magaalada xeebta / dekedda',
    bioLabel: 'Faahfaahin kooban',

    // Home & Market
    homeHeroEyebrow: 'Suuqa Kalluunka Soomaaliya',
    homeHeroTitle: 'Kalluun cusub oo xeebaha ah, si cad loo qiimeeyay.',
    homeHeroSub:
      'Isbarbar dhig qiimaha USD iyo SOS, ku dar gaariga, oo ku bixi EVC Plus si ammaan ah.',
    homeSearchPlaceholder: 'Raadi tuuno, argoosto, Muqdisho...',
    featuredCatch: 'Kalluunka La Xushay',
    recentListings: 'Xayeysiisyada Ugu Dambeeyay',
    nearbySuppliers: 'Qeybiyayaasha Firfircoon',
    browseMarket: 'Eeg Suuqa',
    postNewCatch: 'Soo Geli Kalluun',
    smartSearchBtn: 'Raadinta Caqliga AI',
    priceMaxLabel: 'Ugu badan qiimo',
    minQtyLabel: 'Ugu yar kg',
    allLocations: 'Dhammaan dekedaha',
    allCurrencies: 'USD & SOS',
    onlyAvailable: 'Kaliya kuwa diyaarka ah',
    noListingsFound: 'Ma jiro kalluun waafaqsan shaandheyntaada.',
    requestPurchase: 'Codso Iibsi',
    messageSeller: 'Fariin u dir Iibiyaha',
    reportListing: 'Ka warbixi',
    viewSellerProfile: 'Arag Xogta Iibiyaha',
    sellerInformation: 'Macluumaadka Iibiyaha',
    deliveryMethod: 'Habka Gaarsiinta',
    qualityLabel: 'Tayada iyo Xaaladda',
    availableStock: 'Tirada Diyaarka ah',
    catchDateLabel: 'Taariikhda Qabashada',

    // Add / Edit Product
    addListingTitle: 'Ku Dar Kalluun Cusub',
    editListingTitle: 'Wax Ka Bedel Kalluunka',
    listingTitleLabel: 'Cinwaanka kalluunka',
    speciesLabel: 'Nooca kalluunka',
    categoryLabel: 'Qeybta',
    quantityKgLabel: 'Tirada diyaarka ah (kg)',
    pricePerKgLabel: 'Qiimaha halkii kg',
    uploadPhotoLabel: 'Sawirka kalluunka',
    uploadPhotoHint: 'Soo geli sawir JPG/PNG.',
    descriptionLabel: 'Faahfaahin tayada iyo xaaladda',
    statusLabel: 'Xaaladda helitaanka',

    // AI Matching
    aiMatchTitle: 'Iswaafajinta AI ee Iibsadaha & Iibiyaha',
    aiMatchSub:
      'Qiimayntu waxay ku salaysan tahay xogta dhabta ah oo kaliya. Ka dib codso sharaxaadda Gemini.',
    generateAiInsights: 'Soo saar Sharaxaadda AI',
    generatingAi: 'Falanqeynaya...',
    verifiedScoreTitle: 'Qaybaha Qiimaynta Xogta Dhabta ah',
    noMatchesYet: 'Weli ma jirto iswaafajin. Ku dar kalluun ama codsi iibsi.',

    // Orders & Requests
    newRequestTitle: 'Dir Codsi Iibsi',
    preferredPriceMin: 'Ugu yar qiimo',
    preferredPriceMax: 'Ugu badan qiimo',
    orderHistory: 'Taariikhda Xaaladda Dalabka',
    noOrdersYet: 'Weli ma jiraan dalabyo.',
    noRequestsYet: 'Weli ma jiraan codsiyo.',
    evcPayNowBtn: 'Bixi EVC Plus',
    viewPaymentBtn: 'Xaaladda Lacagta',
    paymentGateWarning:
      'Dalabkan looma bedeli karo Diyaarinaya ilaa Maamuluhu xaqiijiyo lacag-bixinta EVC Plus.',

    // Messaging & Alerts
    conversationsTitle: 'Wadahadallada',
    selectConversation: 'Dooro wadahadal si aad fariin u dirto.',
    typeMessage: 'Qor fariin...',
    noNotifications: 'Ma lihid ogeysiisyo.',

    // Analytics
    analyticsTitle: 'Tirakoobka iyo Warbixinada',
    analyticsSub: 'Dhammaan tirakoobyada waxay ka yimaadeen xogta dhabta ah ee keydsan.',
    aiSummaryBtn: 'Soo saar Warbixinta Suuqa AI',
    totalSalesKpi: 'Wadarta Iibka La Xaqiijiyay',
    totalOrdersKpi: 'Wadarta Dalabyada',
    verifiedPaymentsKpi: 'Lacagaha La Xaqiijiyay',
    pendingPaymentsKpi: 'Lacagaha Sugaya',
    rejectedPaymentsKpi: 'Lacagaha La Diiday',
    activeSellersKpi: 'Iibiyayaal Firfircoon',
    activeBuyersKpi: 'Iibsadayaal Firfircoon',
    bestSellingFishTitle: 'Kalluunka Ugu Iibka Badan',

    // Settings
    settingsTitle: 'Dejinta iyo Xulashada',
    languageTitle: 'Luuqadda / Language',
    profileTitle: 'Xogta Akoonka',
    resetDemoData: 'Dib u celi Xogta Tijaabada',
    resetDemoConfirm: 'Isbedellada gudaha waxaa lagu bedeli doonaa xogta tijaabada asalka ah.',
    androidRoadmapTitle: 'Qoraalka Dhismaha Android & Backend',
    androidRoadmapBody:
      'Deegaankani wuxuu ku shaqeeyaa React/Vite/Express, toos uma dhisi karo APK Android ah. Waad ku rakibi kartaa PWA-gan taleefankaaga Android adigoo isticmaalaya Chrome.',
  },
  en: {
    appName: 'AI Fisheries',
    appFull: 'AI Fisheries Sales & Buyer Matching',
    tagline: 'Connect • Trade • Grow',
    demoDataLabel: 'Demo data',
    verifiedDataLabel: 'Verified record',
    aiGeneratedLabel: 'AI-generated insight',
    localPrototypeNotice:
      'Local browser storage prototype: accounts, listings, orders, and manual EVC Plus verification logs are stored on this device only. Never enter an EVC PIN, OTP, or password.',

    // Nav
    navHome: 'Home',
    navMarket: 'Market',
    navCart: 'Cart',
    navMatch: 'AI Match',
    navOrders: 'Orders',
    navDashboard: 'Dashboard',
    navMessages: 'Messages',
    navRequests: 'Requests',
    navAlerts: 'Alerts',
    navProfile: 'Profile',
    navAnalytics: 'Analytics',
    navSettings: 'Settings',
    navAddListing: 'Add Product',
    navAdmin: 'Admin',
    navVerifyPayments: 'Verify Payments',
    navPaymentHistory: 'Payment History',
    navPaymentSettings: 'EVC Settings',

    // 6 Roles
    role_fisherman: 'Fisherman',
    role_supplier: 'Fish Supplier',
    role_trader: 'Seafood Trader',
    role_buyer: 'Buyer',
    role_restaurant_hotel: 'Restaurant / Hotel',
    role_admin: 'Administrator',

    // Account Status
    as_active: 'Active',
    as_pending_verification: 'Pending Verification',
    as_suspended: 'Suspended',

    // Categories
    cat_all: 'All',
    cat_pelagic: 'Pelagic Fish',
    cat_reef: 'Reef Fish',
    cat_crustacean: 'Lobster & Prawns',
    cat_shellfish: 'Shellfish',
    cat_dried: 'Dried / Salted',

    // Quality & Delivery
    qual_export_grade: 'Export Grade',
    qual_fresh_daily: 'Fresh Daily Catch',
    qual_standard: 'Market Standard',
    qual_frozen: 'Blast Frozen',
    del_pickup: 'Port Pickup',
    del_local_delivery: 'Local Delivery',
    del_cold_chain: 'Cold-Chain Freight',

    // Listing Status
    ls_available: 'Available',
    ls_low_stock: 'Low Stock',
    ls_sold_out: 'Sold Out',
    ls_paused: 'Paused',
    ls_flagged: 'Flagged',

    // 10 Order Statuses
    os_pending: 'Pending',
    os_accepted: 'Accepted',
    os_rejected: 'Rejected',
    os_awaiting_payment: 'Awaiting Payment',
    os_payment_submitted: 'Payment Submitted',
    os_payment_verified: 'Payment Verified',
    os_processing: 'Processing',
    os_ready_for_delivery: 'Ready for Delivery',
    os_completed: 'Completed',
    os_cancelled: 'Cancelled',

    // 6 Payment Statuses
    ps_unpaid: 'Unpaid',
    ps_payment_submitted: 'Payment Submitted',
    ps_under_verification: 'Under Verification',
    ps_verified: 'Verified',
    ps_rejected: 'Rejected',
    ps_refunded: 'Refunded',

    rs_open: 'Open',
    rs_matched: 'Matched',
    rs_fulfilled: 'Fulfilled',
    rs_closed: 'Closed',

    // Actions
    back: 'Back',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    search: 'Search',
    reset: 'Reset',
    viewAll: 'View all',
    continueBtn: 'Continue',
    skip: 'Skip',
    getStarted: 'Get Started',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    register: 'Create Account',
    submit: 'Submit',
    close: 'Close',
    send: 'Send',
    accept: 'Accept',
    reject: 'Reject',
    copy: 'Copy',
    copied: 'Copied',
    markRead: 'Mark all read',
    installApp: 'Install App',
    offlineBanner: 'Offline mode — local cached data is active.',
    perKg: '/kg',
    kgUnit: 'kg',

    // Pricing & Cart
    currencyLabel: 'Currency',
    minOrderQtyLabel: 'Minimum order (kg)',
    deliveryFeeLabel: 'Delivery fee',
    subtotalLabel: 'Subtotal',
    totalPayableLabel: 'Final amount payable',
    addToCart: 'Add to Cart',
    viewCart: 'View Cart',
    proceedCheckout: 'Proceed to Checkout',
    placeOrder: 'Place Order & Pay EVC',
    emptyCartTitle: 'Your cart is empty',
    emptyCartBody: 'Add fresh fish listings from the marketplace to start checkout.',

    // EVC Plus Payment
    evcTitle: 'EVC Plus Payment Instructions',
    evcSecurityBanner:
      'SECURITY NOTICE: Never share or enter an EVC PIN, OTP, or password anywhere in this app. Payments are verified manually by an administrator after checking the transaction reference.',
    evcReceivingNumberLabel: 'Official EVC Plus Receiving Number',
    evcBusinessNameLabel: 'Business Name',
    evcOrderRefLabel: 'Order Reference Number',
    evcExactAmountLabel: 'Exact Amount to Pay',
    evcProceedSubmit: 'I Sent the Payment — Submit Details',
    submitPaymentTitle: 'Submit EVC Plus Payment Details',
    evcSenderPhoneLabel: 'Buyer EVC Sender Phone Number',
    txRefLabel: 'Transaction ID / Payment Reference',
    amountSentLabel: 'Amount Sent',
    paymentDateTimeLabel: 'Payment Date & Time',
    receiptUploadLabel: 'Payment Receipt / Screenshot (Optional)',
    paymentStatusTitle: 'Payment Status',
    verificationMethodManual: 'Manual Administrator Verification (no EVC API connected)',
    duplicateTxError: 'This Transaction ID has already been submitted. Duplicate payment references are blocked.',
    verifyBtn: 'Approve & Verify',
    underReviewBtn: 'Mark Under Verification',
    rejectPaymentBtn: 'Reject Payment',
    refundBtn: 'Mark Refunded',
    adminNoteLabel: 'Administrator verification note (required)',
    auditLogTitle: 'Administrator Payment Audit Log',
    sosRateLabel: 'Reference exchange rate (1 USD = ? SOS)',
    paymentSettingsTitle: 'Business Payment Settings (EVC Plus)',
    evcInstructionsEnLabel: 'Instructions (English)',
    evcInstructionsSoLabel: 'Instructions (Somali)',

    // Onboarding
    ob1Title: 'Direct from Somali Shores to Buyers',
    ob1Body:
      'Connect fishermen, suppliers, seafood traders, restaurants, and hotels across Mogadishu, Berbera, Bosaso, Kismayo, and Hobyo.',
    ob2Title: 'Dynamic USD / SOS Pricing & Secure EVC Plus',
    ob2Body:
      'Automatic kg subtotal and delivery fee calculation paired with manual admin-verified EVC Plus submissions and immutable audit logs.',
    ob3Title: 'Real-Data AI Buyer & Seller Matching',
    ob3Body:
      'Surface relevant matches using species, quantity, price, delivery needs, and port proximity—never inventing prices or availability.',

    // Auth
    welcomeBack: 'Welcome back',
    signInSubtitle: 'Sign in using your phone number or email.',
    emailOrPhoneLabel: 'Phone number or email',
    passwordLabel: 'Password',
    forgotPassword: 'Forgot password?',
    resetPasswordTitle: 'Recover Password',
    resetPasswordNote:
      'Local prototype recovery: verify your phone or email to set a new password on this device.',
    newPasswordLabel: 'New password',
    quickDemoTitle: 'Quick demo accounts (all 6 roles)',
    chooseRoleTitle: 'Select your account type',
    chooseRoleSubtitle: 'Dashboards and permissions adapt to your role.',
    verifyAccountTitle: 'Verify Account',
    fullNameLabel: 'Full name',
    businessNameLabel: 'Business / boat name',
    phoneLabel: 'Phone number',
    locationLabel: 'Coastal city / port',
    bioLabel: 'Short description',

    // Home & Market
    homeHeroEyebrow: 'Somalia Seafood Marketplace',
    homeHeroTitle: 'Fresh coastal catch, transparently priced.',
    homeHeroSub:
      'Compare listings in USD or SOS, manage your cart, and pay safely via verified EVC Plus.',
    homeSearchPlaceholder: 'Search tuna, lobster, Mogadishu...',
    featuredCatch: 'Featured Catch',
    recentListings: 'Recently Added Listings',
    nearbySuppliers: 'Active Suppliers',
    browseMarket: 'Browse Marketplace',
    postNewCatch: 'Add Product',
    smartSearchBtn: 'AI Smart Search',
    priceMaxLabel: 'Max price',
    minQtyLabel: 'Min kg',
    allLocations: 'All ports',
    allCurrencies: 'USD & SOS',
    onlyAvailable: 'Available only',
    noListingsFound: 'No fish listings match your filters.',
    requestPurchase: 'Request Purchase',
    messageSeller: 'Message Seller',
    reportListing: 'Report',
    viewSellerProfile: 'View Seller Profile',
    sellerInformation: 'Seller Information',
    deliveryMethod: 'Delivery Option',
    qualityLabel: 'Quality & Condition',
    availableStock: 'Available Stock',
    catchDateLabel: 'Catch Date',

    // Add / Edit Product
    addListingTitle: 'Add Fish Product',
    editListingTitle: 'Edit Fish Product',
    listingTitleLabel: 'Product headline',
    speciesLabel: 'Fish species',
    categoryLabel: 'Category',
    quantityKgLabel: 'Available quantity (kg)',
    pricePerKgLabel: 'Price per kg',
    uploadPhotoLabel: 'Fish photograph',
    uploadPhotoHint: 'Upload JPG/PNG photo.',
    descriptionLabel: 'Quality, freshness & handling notes',
    statusLabel: 'Availability status',

    // AI Matching
    aiMatchTitle: 'AI Buyer & Seller Matching',
    aiMatchSub:
      'Compatibility uses real stored records only. Request optional Gemini explanations grounded in those figures.',
    generateAiInsights: 'Generate AI Explanations',
    generatingAi: 'Analyzing...',
    verifiedScoreTitle: 'Verified Compatibility Breakdown',
    noMatchesYet: 'No compatible matches yet. Add a product or purchase request.',

    // Orders & Requests
    newRequestTitle: 'Submit Purchase Request',
    preferredPriceMin: 'Min price',
    preferredPriceMax: 'Max price',
    orderHistory: 'Order Status Timeline',
    noOrdersYet: 'No orders yet.',
    noRequestsYet: 'No purchase requests yet.',
    evcPayNowBtn: 'Pay with EVC Plus',
    viewPaymentBtn: 'Payment Status',
    paymentGateWarning:
      'Order cannot advance to Processing until an administrator verifies the EVC Plus payment.',

    // Messaging & Alerts
    conversationsTitle: 'Conversations',
    selectConversation: 'Select a conversation to start messaging.',
    typeMessage: 'Write a message...',
    noNotifications: 'You have no notifications.',

    // Analytics
    analyticsTitle: 'Analytics & Reports',
    analyticsSub: 'All statistics below are calculated strictly from actual stored records.',
    aiSummaryBtn: 'Generate AI Market Summary',
    totalSalesKpi: 'Verified Sales',
    totalOrdersKpi: 'Total Orders',
    verifiedPaymentsKpi: 'Verified Payments',
    pendingPaymentsKpi: 'Pending Payments',
    rejectedPaymentsKpi: 'Rejected Payments',
    activeSellersKpi: 'Active Sellers',
    activeBuyersKpi: 'Active Buyers',
    bestSellingFishTitle: 'Best-Selling Fish Species',

    // Settings
    settingsTitle: 'Settings & Preferences',
    languageTitle: 'Language / Luuqadda',
    profileTitle: 'User Profile',
    resetDemoData: 'Reset Demo Data',
    resetDemoConfirm: 'All local changes will be replaced with the labeled demo dataset.',
    androidRoadmapTitle: 'Android & Backend Architecture Notes',
    androidRoadmapBody:
      'This workspace runs React/Vite/Express and cannot compile a native Android APK directly. Install this PWA on Android via Chrome, and port the repository & API contracts to Kotlin + Jetpack Compose when moving to Android Studio.',
  },
} as const;

export type TranslationKey = keyof typeof DICT.so;

export function t(lang: Language, key: TranslationKey): string {
  return DICT[lang][key] ?? DICT.en[key] ?? key;
}

export function roleLabel(lang: Language, role: UserRole): string {
  return t(lang, `role_${role}` as TranslationKey);
}

export function accountStatusLabel(lang: Language, status: AccountStatus): string {
  return t(lang, `as_${status}` as TranslationKey);
}

export function categoryLabel(lang: Language, cat: FishCategory | 'all'): string {
  return t(lang, `cat_${cat}` as TranslationKey);
}

export function qualityLabel(lang: Language, q: QualityGrade): string {
  return t(lang, `qual_${q}` as TranslationKey);
}

export function deliveryLabel(lang: Language, d: DeliveryOption): string {
  return t(lang, `del_${d}` as TranslationKey);
}

export function listingStatusLabel(lang: Language, s: ListingStatus): string {
  return t(lang, `ls_${s}` as TranslationKey);
}

export function orderStatusLabel(lang: Language, s: OrderStatus): string {
  return t(lang, `os_${s}` as TranslationKey);
}

export function paymentStatusLabel(lang: Language, s: PaymentStatus): string {
  return t(lang, `ps_${s}` as TranslationKey);
}

export function requestStatusLabel(lang: Language, s: RequestStatus): string {
  return t(lang, `rs_${s}` as TranslationKey);
}

export function isSellerRole(role: UserRole): boolean {
  return role === 'fisherman' || role === 'supplier' || role === 'trader';
}

export function isBuyerRole(role: UserRole): boolean {
  return role === 'buyer' || role === 'restaurant_hotel' || role === 'trader';
}

export const siteConfig = {
  brandName: "CIC License",
  companyFullName: "Công ty Cổ phần Công nghệ và Tư vấn CIC",
  portalTitle: "Cổng Quản lý Bản quyền Phần mềm – CIC",
  adminTitle: "Hệ thống Quản trị Bản quyền – CIC",
  contact: {
    supportEmail: "info@cic.com.vn",
    hotline: "024 3976 1381",
    website: "https://www.cic.com.vn",
  },
  legalIssuer: {
    companyLine1: "CÔNG TY CỔ PHẦN",
    companyLine2: "CÔNG NGHỆ VÀ TƯ VẤN CIC",
    companyFullUpper: "CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ TƯ VẤN CIC",
    address: "Số 37 Lê Đại Hành, Phường Lê Đại Hành, Quận Hai Bà Trưng, TP. Hà Nội",
    taxCode: "0100106169",
    phone: "(024) 3974 6798",
    portalUrl: "https://qlkh.cic.com.vn",
    defaultIssuePlace: "Hà Nội",
    defaultSenderRepName: "Phạm Quốc Hưng",
    defaultSenderRepTitle: "Giám đốc Trung tâm Giải pháp Phần mềm",
  },
  defaults: {
    expiryAlertMilestonesDays: [-60, -30, 0, 30] as readonly number[],
    postActivationCareDays: [365, 730] as readonly number[],
    expiringSoonThresholdDays: 30,
  },
} as const;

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
  defaults: {
    expiryAlertMilestonesDays: [-60, -30, 0, 30] as readonly number[],
    postActivationCareDays: [365, 730] as readonly number[],
    expiringSoonThresholdDays: 30,
  },
} as const;

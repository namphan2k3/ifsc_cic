"use client";

import * as React from "react";
import { InfoTooltip } from "@/components/ui/info-tooltip";

interface CreateHandoverDocPartiesFieldsProps {
  issuePlace: string;
  onIssuePlaceChange: (v: string) => void;
  issueDate: string;
  onIssueDateChange: (v: string) => void;
  copiesCount: string;
  onCopiesCountChange: (v: string) => void;
  senderRepName: string;
  onSenderRepNameChange: (v: string) => void;
  senderRepTitle: string;
  onSenderRepTitleChange: (v: string) => void;
  senderAuthNote: string;
  onSenderAuthNoteChange: (v: string) => void;
  receiverRepName: string;
  onReceiverRepNameChange: (v: string) => void;
  receiverRepTitle: string;
  onReceiverRepTitleChange: (v: string) => void;
  receiverItContact: string;
  onReceiverItContactChange: (v: string) => void;
  receiverAddress: string;
  onReceiverAddressChange: (v: string) => void;
  receiverPhone: string;
  onReceiverPhoneChange: (v: string) => void;
  legalBasesText: string;
  onLegalBasesTextChange: (v: string) => void;
}

export function CreateHandoverDocPartiesFields(
  props: CreateHandoverDocPartiesFieldsProps,
) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="doc-place"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Địa danh
          </label>
          <input
            id="doc-place"
            type="text"
            value={props.issuePlace}
            onChange={(e) => props.onIssuePlaceChange(e.target.value)}
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-date"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Ngày ban hành *
          </label>
          <input
            id="doc-date"
            type="date"
            required
            value={props.issueDate}
            onChange={(e) => props.onIssueDateChange(e.target.value)}
            className="input-cic tabular-nums"
          />
        </div>
        <div>
          <label
            htmlFor="doc-copies"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Số bản in
          </label>
          <input
            id="doc-copies"
            type="number"
            min={1}
            max={10}
            value={props.copiesCount}
            onChange={(e) => props.onCopiesCountChange(e.target.value)}
            className="input-cic tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="doc-sender-name"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Đại diện Bên Giao (CIC) *
          </label>
          <input
            id="doc-sender-name"
            required
            value={props.senderRepName}
            onChange={(e) => props.onSenderRepNameChange(e.target.value)}
            placeholder="VD: Nguyễn Hoàng Hà"
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-sender-title"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Chức vụ Bên Giao *
          </label>
          <input
            id="doc-sender-title"
            required
            value={props.senderRepTitle}
            onChange={(e) => props.onSenderRepTitleChange(e.target.value)}
            placeholder="VD: Tổng giám đốc"
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-sender-auth"
            className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            <span>Giấy ủy quyền (nếu có)</span>
            <InfoTooltip content="Hiển thị trong ngoặc ngay sau chức vụ Bên Giao theo chuẩn Nghị định 30 (VD: Theo GUQ số 12/2026/UQ-CIC)." />
          </label>
          <input
            id="doc-sender-auth"
            value={props.senderAuthNote}
            onChange={(e) => props.onSenderAuthNoteChange(e.target.value)}
            placeholder="VD: Theo GUQ số .../UQ-CIC"
            className="input-cic"
          />
        </div>

        <div>
          <label
            htmlFor="doc-receiver-name"
            className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            <span>Đại diện Bên Nhận</span>
            <InfoTooltip content="Tự lấy từ Hồ sơ Khách hàng khi chọn công ty và cho phép sửa trực tiếp cho từng đợt ký." />
          </label>
          <input
            id="doc-receiver-name"
            value={props.receiverRepName}
            onChange={(e) => props.onReceiverRepNameChange(e.target.value)}
            placeholder="Họ tên người ký nhận"
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-receiver-title"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Chức vụ Bên Nhận
          </label>
          <input
            id="doc-receiver-title"
            value={props.receiverRepTitle}
            onChange={(e) => props.onReceiverRepTitleChange(e.target.value)}
            placeholder="VD: Giám đốc"
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-it-contact"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Đầu mối IT tiếp nhận
          </label>
          <input
            id="doc-it-contact"
            value={props.receiverItContact}
            onChange={(e) => props.onReceiverItContactChange(e.target.value)}
            placeholder="Email / SĐT kỹ sư IT"
            className="input-cic"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="doc-receiver-address"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Địa chỉ Bên Nhận trên văn bản
          </label>
          <input
            id="doc-receiver-address"
            value={props.receiverAddress}
            onChange={(e) => props.onReceiverAddressChange(e.target.value)}
            placeholder="Theo hồ sơ đăng ký pháp nhân"
            className="input-cic"
          />
        </div>
        <div>
          <label
            htmlFor="doc-receiver-phone"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Điện thoại Bên Nhận
          </label>
          <input
            id="doc-receiver-phone"
            value={props.receiverPhone}
            onChange={(e) => props.onReceiverPhoneChange(e.target.value)}
            placeholder="Số điện thoại đơn vị"
            className="input-cic tabular-nums"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="doc-legal-bases"
          className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          <span>Căn cứ pháp lý (mỗi dòng 1 căn cứ)</span>
          <InfoTooltip content="Tự sinh theo Hợp đồng & loại văn bản; bạn có thể sửa hoặc thêm dòng Quyết định phê duyệt thầu trước khi phát hành. Văn bản đã phát hành sẽ khóa nguyên trạng theo NĐ 30." />
        </label>
        <textarea
          id="doc-legal-bases"
          rows={3}
          value={props.legalBasesText}
          onChange={(e) => props.onLegalBasesTextChange(e.target.value)}
          className="input-cic !h-auto py-2 leading-relaxed"
        />
      </div>
    </div>
  );
}

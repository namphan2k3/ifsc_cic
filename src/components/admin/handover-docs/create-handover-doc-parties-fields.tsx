"use client";

import * as React from "react";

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
  receiverRepName: string;
  onReceiverRepNameChange: (v: string) => void;
  receiverRepTitle: string;
  onReceiverRepTitleChange: (v: string) => void;
  receiverItContact: string;
  onReceiverItContactChange: (v: string) => void;
}

export function CreateHandoverDocPartiesFields(
  props: CreateHandoverDocPartiesFieldsProps,
) {
  return (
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
          className="input-cic"
        />
      </div>
      <div className="sm:col-span-2">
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
          className="input-cic"
        />
      </div>

      <div>
        <label
          htmlFor="doc-receiver-name"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Đại diện Bên Nhận
        </label>
        <input
          id="doc-receiver-name"
          value={props.receiverRepName}
          onChange={(e) => props.onReceiverRepNameChange(e.target.value)}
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
          className="input-cic"
        />
      </div>
    </div>
  );
}

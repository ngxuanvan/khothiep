"use client";

import { useState, type FormEvent } from "react";

export function DemoRsvp() {
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <form className="invite-demo-form" onSubmit={onSubmit}>
      <label>
        Tên khách mời
        <input name="guestName" placeholder="Nhập tên của bạn" required />
      </label>
      <fieldset>
        <legend>Bạn có thể tham dự không?</legend>
        <label className="invite-radio">
          <input type="radio" name="attendance" value="yes" required />
          Mình sẽ tham dự
        </label>
        <label className="invite-radio">
          <input type="radio" name="attendance" value="no" required />
          Mình xin phép vắng mặt
        </label>
      </fieldset>
      <button type="submit">Gửi xác nhận demo</button>
      {submitted && (
        <p role="status" className="invite-demo-status">
          Đã mô phỏng gửi RSVP. Thông tin này không được lưu.
        </p>
      )}
    </form>
  );
}

export function DemoWishForm() {
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <form className="invite-demo-form" onSubmit={onSubmit}>
      <label>
        Lời chúc của bạn
        <textarea name="wish" rows={4} placeholder="Gửi đôi lời đến cô dâu và chú rể" required />
      </label>
      <button type="submit">Gửi lời chúc demo</button>
      {submitted && (
        <p role="status" className="invite-demo-status">
          Cảm ơn lời chúc của bạn. Đây là thao tác demo và không ghi dữ liệu.
        </p>
      )}
    </form>
  );
}

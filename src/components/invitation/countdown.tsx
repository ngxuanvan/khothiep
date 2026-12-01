"use client";

import { useEffect, useState } from "react";

interface CountdownValue {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getCountdown(target: string): CountdownValue {
  const remaining = Math.max(0, new Date(target).getTime() - Date.now());
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1_000) % 60),
  };
}

export function Countdown({ target }: { target: string }) {
  const [value, setValue] = useState<CountdownValue>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    const update = () => setValue(getCountdown(target));
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [target]);

  const items = [
    { value: value.days, label: "Ngày" },
    { value: value.hours, label: "Giờ" },
    { value: value.minutes, label: "Phút" },
    { value: value.seconds, label: "Giây" },
  ];

  return (
    <div className="invite-countdown" aria-label="Thời gian đếm ngược đến ngày cưới">
      {items.map((item) => (
        <div key={item.label}>
          <strong>{String(item.value).padStart(2, "0")}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

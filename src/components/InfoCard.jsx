import React from "react";

export default function InfoCard({ text1, text2, icon, size=20, className="", classIcon="", classText="text-lg font-semibold text-gray-800" }) {
  return (
    <div className={`flex flex-col items-center text-center p-4 rounded-2xl  max-w-xs ${className}`}>
      <img
        src={icon}
        alt={text1}
        className={`w-${size} h-${size} object-contain mb-3 ${classIcon}`}
      />
      <p className={`${classText}`}>{text1}</p>
      {text2 && <p className="text-sm text-gray-500">{text2}</p>}
    </div>
  )
}

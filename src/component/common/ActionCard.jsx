import React from "react";
import { motion } from "framer-motion";

function ActionCard({ icon, title, description, buttonText, onClick, gradient, delay }) {
  const gradientClasses = {
    blue: "from-info to-primary hover:from-info-hover hover:to-primary-hover",
    indigo: "from-primary to-primary hover:from-primary-hover hover:to-primary-hover",
    purple: "from-primary to-primary hover:from-primary-hover hover:to-primary-hover"
  };

  const iconGradients = {
    blue: "from-info to-info-hover",
    indigo: "from-primary to-primary-hover",
    purple: "from-primary to-primary-hover"
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
      whileHover={{ y: -2 }}
      className="border bg-surface/80 backdrop-blur-xl rounded-2xl shadow-xl shadow-canvas/20 border-border p-8 hover:shadow-2xl transition-[box-shadow,transform] duration-220 ease-out"
    >
      <div className={`w-14 h-14 bg-gradient-to-br ${iconGradients[gradient]} rounded-2xl flex items-center justify-center mb-6 shadow-lg`}>
        {icon}
      </div>

      <h3 className="text-2xl font-bold text-content mb-3">{title}</h3>
      <p className="text-content-muted mb-6 text-sm leading-relaxed">
        {description}
      </p>

      <button
        onClick={onClick}
        className={`w-full bg-gradient-to-r ${gradientClasses[gradient]} text-inverse py-3 rounded-2xl font-semibold shadow-lg transition-[transform,background-color] duration-150 ease-out transform hover:scale-[1.01] flex items-center justify-center gap-2`}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
        {buttonText}
      </button>
    </motion.div>
  );
}

export default ActionCard;

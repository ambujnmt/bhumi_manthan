'use client'

import React from "react";
import CmsPage from "./CmsPage";
import { fetchTerms } from "../../../../utils/fetchApi";

export default function TermsAndCondition() {
  return <CmsPage fetchPage={fetchTerms} fallbackTitle="Terms & Conditions" />;
}

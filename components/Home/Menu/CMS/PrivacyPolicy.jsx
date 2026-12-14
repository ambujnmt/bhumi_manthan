'use client'

import React from "react";
import CmsPage from "./CmsPage";
import { fetchPrivacyPolicies } from "../../../../utils/fetchApi";

export default function PrivacyPolicy() {
  return <CmsPage fetchPage={fetchPrivacyPolicies} fallbackTitle="Privacy Policy" />;
}

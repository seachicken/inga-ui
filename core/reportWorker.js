import { createReportModel } from './reportModel.js';

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ revision: data.revision, model: createReportModel(data.report, data.scope, data.sourceRoots) });
  } catch (error) {
    self.postMessage({ revision: data.revision, error: String(error) });
  }
};

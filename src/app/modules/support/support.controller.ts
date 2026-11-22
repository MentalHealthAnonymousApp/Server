import httpStatus from 'http-status';
import catchAsync from '../../utilities/catchasync';
import sendResponse from '../../utilities/sendResponse';
import SupportService from './support.service';

const createContactMessage = catchAsync(async (req, res) => {
  const result = await SupportService.createContactMessage(req.body);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: 'Thanks for getting in touch. A member of our team will reply by email.',
    data: result,
  });
});

const createSupport = catchAsync(async (req, res) => {
  const result = await SupportService.createSupport(req.user, req.body);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: 'Support ticket created successfully',
    data: result,
  });
});

const getAllSupport = catchAsync(async (req, res) => {
  const result = await SupportService.getAllSupport(req.query);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Support retrieved successfully',
    meta: result.meta,
    data: result.result,
  });
});

const getSupportStats = catchAsync(async (_req, res) => {
  const result = await SupportService.getSupportStats();
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Support stats retrieved successfully',
    data: result,
  });
});

const updateStatus = catchAsync(async (req, res) => {
  const result = await SupportService.updateStatus(req.params.id, req.body, req.user.id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: result.status === 'RESOLVED' ? 'Marked as resolved' : 'Reopened',
    data: result,
  });
});

const getSingle = catchAsync(async (req, res) => {
  const result = await SupportService.getSingle(req.params.id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Support retrieved successfully',
    data: result,
  });
});

const SupportController = {
  createContactMessage,
  createSupport,
  getAllSupport,
  getSupportStats,
  updateStatus,
  getSingle,
};

export default SupportController;

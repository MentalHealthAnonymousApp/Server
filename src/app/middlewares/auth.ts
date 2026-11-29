/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable no-unused-vars */
import { NextFunction, Request, Response } from 'express';
import httpStatus from 'http-status';
import jwt, { JwtPayload } from 'jsonwebtoken';
import config from '../config';
import AppError from '../error/appError';
import SuperAdmin from '../modules/superAdmin/superAdmin.model';
import { USER_ROLE } from '../modules/user/user.constant';
import { TUserRole } from '../modules/user/user.interface';
import catchAsync from '../utilities/catchasync';
import NormalUser from '../modules/normal_user/normal_user.model';
import Admin from '../modules/admin/admin.model';

// make costume interface

const auth = (...requiredRoles: TUserRole[]) => {
    return catchAsync(
        async (req: Request, res: Response, next: NextFunction) => {
            // check if the token is sent from client -----
            let token = req?.headers?.authorization;

            if (!token) {
                throw new AppError(
                    httpStatus.UNAUTHORIZED,
                    'You are not authorized'
                );
            }

            if (token.startsWith('Bearer ')) {
                token = token.slice(7, token.length);
            }

            let decoded;

            try {
                decoded = jwt.verify(
                    token,
                    config.jwt_access_secret as string
                ) as JwtPayload;
            } catch (err) {
                throw new AppError(httpStatus.UNAUTHORIZED, 'Token is expired');
            }

            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { id, role, email, profileId, iat } = decoded;

            if (!decoded) {
                throw new AppError(httpStatus.UNAUTHORIZED, 'Token is expired');
            }

            // get the user if that here ---------
            // const user = await User.findById(id);
            const userSelect = {
                path: 'user',
                select: '_id isDeleted isBlocked isVerified passwordChangedAt isActive',
            };
            let profileData: any;
            if (role === USER_ROLE.admin) {
                profileData = await Admin.findOne({ user: id })
                    .select('_id user')
                    .populate(userSelect);
            } else if (role === USER_ROLE.user) {
                profileData = await NormalUser.findOne({ user: id })
                    .select('_id user')
                    .populate(userSelect);
            } else if (role === USER_ROLE.superAdmin) {
                profileData = await SuperAdmin.findOne({ user: id })
                    .select('_id user')
                    .populate(userSelect);
            }
            if (!profileData) {
                throw new AppError(httpStatus.UNAUTHORIZED, 'Unauthorized access');
            }
            const { user } = profileData;
            if (!user) {
                throw new AppError(
                    httpStatus.UNAUTHORIZED,
                    'Unauthorized access'
                );
            }
            if (user.isDeleted) {
                throw new AppError(
                    httpStatus.UNAUTHORIZED,
                    'Unauthorized access'
                );
            }
            if (user.isBlocked) {
                throw new AppError(
                    httpStatus.UNAUTHORIZED,
                    'Your account is blocked'
                );
            }
            if (!user?.isVerified) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    'You are not verified user'
                );
            }
            if (!user.isActive) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    'Your account  is inactivated , please contact support'
                );
            }

            // if (
            //   user?.passwordChangedAt &&
            //   (await User.isJWTIssuedBeforePasswordChange(
            //     user?.passwordChangedAt,
            //     iat as number,
            //   ))
            // ) {
            //   throw new AppError(httpStatus.FORBIDDEN, 'You are not authorized 2');
            // }
            if (requiredRoles && !requiredRoles.includes(role)) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    'You do not have permission to perform this action'
                );
            }
            // add those properties in req
            req.user = decoded as JwtPayload;
            req.user.profileId = profileData._id.toString();
            next();
        }
    );
};

export default auth;
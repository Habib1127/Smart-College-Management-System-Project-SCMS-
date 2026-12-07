import mongoose, { Schema, type Model } from "mongoose";

export interface IRevokedTokenDoc {
  _id: string;
  expiresAt: Date;
}

const revokedTokenSchema = new Schema<IRevokedTokenDoc>(
  {
    _id: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false }
);

export const RevokedTokenModel: Model<IRevokedTokenDoc> =
  mongoose.models.RevokedToken ||
  mongoose.model<IRevokedTokenDoc>("RevokedToken", revokedTokenSchema);

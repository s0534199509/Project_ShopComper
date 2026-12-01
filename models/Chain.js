import { Schema, model } from 'mongoose';

const chainSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Please enter a chain name'],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Chain = model('Chain', chainSchema);
export default Chain;
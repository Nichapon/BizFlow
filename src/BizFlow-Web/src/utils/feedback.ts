import Swal from "sweetalert2";
import toastr from "toastr";

toastr.options = {
  closeButton: true,
  newestOnTop: true,
  positionClass: "toast-top-right",
  preventDuplicates: true,
  progressBar: true,
  timeOut: 2600,
};

export const confirmAction = async (title: string, text?: string) => {
  const result = await Swal.fire({
    title,
    text,
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#8e44ff",
    cancelButtonColor: "#9c9fa6",
    confirmButtonText: "Confirm",
    cancelButtonText: "Cancel",
    reverseButtons: true,
  });

  return result.isConfirmed;
};

export const notifySuccess = (message: string, title = "Success") => {
  toastr.success(message, title);
};

export const notifyError = (message: string, title = "Error") => {
  toastr.error(message, title);
};

export const notifyWarning = (message: string, title = "Warning") => {
  toastr.warning(message, title);
};

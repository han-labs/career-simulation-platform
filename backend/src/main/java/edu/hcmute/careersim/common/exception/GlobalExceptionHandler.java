package edu.hcmute.careersim.common.exception;

import edu.hcmute.careersim.common.response.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.util.Comparator;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(DomainValidationException.class)
    public ResponseEntity<ErrorResponse> domainFields(
            DomainValidationException e, HttpServletRequest request) {
        return ResponseEntity.unprocessableEntity()
                .body(
                        ErrorResponse.validation(
                                e.getErrorCode().getCode(),
                                e.getMessage(),
                                request.getRequestURI(),
                                e.fields().entrySet().stream()
                                        .sorted(java.util.Map.Entry.comparingByKey())
                                        .map(
                                                f ->
                                                        new ErrorResponse.FieldViolation(
                                                                f.getKey(), f.getValue()))
                                        .toList()));
    }

    @ExceptionHandler({
        org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
        org.springframework.web.bind.MissingServletRequestParameterException.class,
        org.springframework.web.multipart.support.MissingServletRequestPartException.class,
        org.springframework.web.multipart.MaxUploadSizeExceededException.class
    })
    public ResponseEntity<ErrorResponse> invalidParameter(HttpServletRequest request) {
        return ResponseEntity.status(request.getRequestURI().contains("/v2/") ? 422 : 400)
                .body(
                        ErrorResponse.of(
                                "VALIDATION_ERROR",
                                "The request is invalid.",
                                request.getRequestURI()));
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> malformed(HttpServletRequest request) {
        return ResponseEntity.status(request.getRequestURI().contains("/v2/") ? 422 : 400)
                .body(
                        ErrorResponse.of(
                                "INVALID_BODY",
                                "Invalid or unknown request fields.",
                                request.getRequestURI()));
    }

    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> integrity(
            org.springframework.dao.DataIntegrityViolationException exception,
            HttpServletRequest request) {
        log.warn(
                "Data integrity violation at {}: {}",
                request.getRequestURI(),
                exception.getMostSpecificCause().getMessage());
        return ResponseEntity.status(409)
                .body(
                        ErrorResponse.of(
                                "CONFLICT",
                                "The operation conflicts with stored relationships or immutable state.",
                                request.getRequestURI()));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ErrorResponse> handleApiException(
            ApiException exception, HttpServletRequest request) {
        ErrorCode errorCode = exception.getErrorCode();
        ErrorResponse response =
                ErrorResponse.of(
                        errorCode.getCode(), exception.getMessage(), request.getRequestURI());
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleInvalidBody(
            MethodArgumentNotValidException exception, HttpServletRequest request) {
        List<ErrorResponse.FieldViolation> violations =
                exception.getBindingResult().getFieldErrors().stream()
                        .sorted(Comparator.comparing(FieldError::getField))
                        .map(
                                error ->
                                        new ErrorResponse.FieldViolation(
                                                error.getField(), error.getDefaultMessage()))
                        .toList();
        return validationResponse(request, violations);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(
            ConstraintViolationException exception, HttpServletRequest request) {
        List<ErrorResponse.FieldViolation> violations =
                exception.getConstraintViolations().stream()
                        .map(
                                violation ->
                                        new ErrorResponse.FieldViolation(
                                                violation.getPropertyPath().toString(),
                                                violation.getMessage()))
                        .sorted(Comparator.comparing(ErrorResponse.FieldViolation::field))
                        .toList();
        return validationResponse(request, violations);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpected(
            Exception exception, HttpServletRequest request) {
        log.error("Unhandled exception at {}", request.getRequestURI(), exception);
        ErrorCode errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
        return ResponseEntity.status(errorCode.getStatus())
                .body(
                        ErrorResponse.of(
                                errorCode.getCode(),
                                errorCode.getDefaultMessage(),
                                request.getRequestURI()));
    }

    private ResponseEntity<ErrorResponse> validationResponse(
            HttpServletRequest request, List<ErrorResponse.FieldViolation> violations) {
        ErrorCode errorCode = ErrorCode.VALIDATION_ERROR;
        return ResponseEntity.status(
                        request.getRequestURI().contains("/v2/")
                                ? 422
                                : errorCode.getStatus().value())
                .body(
                        ErrorResponse.validation(
                                errorCode.getCode(),
                                errorCode.getDefaultMessage(),
                                request.getRequestURI(),
                                violations));
    }
}
